import { Injectable } from '@angular/core';
import { of, throwError, type Observable } from 'rxjs';

import { createAppError } from '@shared/models/app-error.model';

import type {
  CreateProjectTaskDto,
  ProjectRole,
  ProjectWork,
  SaveProjectTeamMemberDto,
} from '../models/project.model';
import { toProjectWork, type ProjectWorkDto } from '../utils/project-work.util';
import { ProjectWorkApi, type ProjectRoleChanges, type TeamInvitationDto, type TeamInvitationResult } from './project-work-api';
import { PROJECTS_SEED } from './projects-seed.data';

type Mutable<T> = { -readonly [K in keyof T]: T[K] };
interface State {
  invitations: ProjectWorkDto['invitations'][number][];
  team: Mutable<ProjectWorkDto['team'][number]>[];
  tasks: Mutable<ProjectWorkDto['tasks'][number]>[];
  activities: ProjectWorkDto['activities'][number][];
}

const STATUS = { pending: 'Pendiente', in_progress: 'En curso', completed: 'Completado' } as const;
const ROLES = ['Responsable del proyecto', 'Coordinación técnica', 'Supervisión de obra', 'Colaborador de campo'];

/** Equipo y actividades en memoria (`useMockProjects`): se pierden al recargar, a diferencia de la API real. */
@Injectable()
export class MockProjectWorkApi extends ProjectWorkApi {
  private readonly byProject = new Map<string, State>();
  private readonly roleLists = new Map<string, ProjectRole[]>();
  private sequence = 0;

  override load(projectId: string): Observable<ProjectWork> {
    return of(this.view(projectId));
  }

  override importLegacy(projectId: string): Observable<ProjectWork> {
    return of(this.view(projectId));
  }

  override saveTeam(projectId: string, members: readonly SaveProjectTeamMemberDto[]): Observable<ProjectWork> {
    const state = this.state(projectId);
    state.team = members.map((dto) => {
      const current = state.team.find((m) => m.id === dto.id || m.name === dto.name);
      return current ? { ...current, role: dto.role } : this.member(dto);
    });
    this.record(state, 'assignment', 'Actualizaste el equipo', '');
    return of(this.view(projectId));
  }

  override invite(projectId: string, { email, role }: TeamInvitationDto): Observable<TeamInvitationResult> {
    const state = this.state(projectId);
    const others = state.invitations.filter((i) => i.email !== email);
    state.invitations = [...others, { id: this.nextId('inv'), email, role, expired: false }];
    this.record(state, 'assignment', 'Invitaste a una persona al equipo', role);
    return of({ work: this.view(projectId), emailSent: true });
  }

  override resendInvitation(): Observable<boolean> {
    return of(true);
  }

  override removeInvitation(projectId: string, invitationId: string): Observable<ProjectWork> {
    const state = this.state(projectId);
    state.invitations = state.invitations.filter((i) => i.id !== invitationId);
    return of(this.view(projectId));
  }

  override createTasks(projectId: string, tasks: readonly CreateProjectTaskDto[]): Observable<ProjectWork> {
    const state = this.state(projectId);
    state.tasks = [...tasks.map((dto) => ({ id: this.nextId('t'), ...this.fields(state, dto) })), ...state.tasks];
    this.record(state, 'assignment', `Creaste ${tasks.length === 1 ? 'una actividad' : `${tasks.length} actividades`}`, tasks[0]?.name ?? '');
    return of(this.view(projectId));
  }

  override updateTask(projectId: string, taskId: string, dto: CreateProjectTaskDto): Observable<ProjectWork> {
    const state = this.state(projectId);
    const task = state.tasks.find((t) => t.id === taskId);
    if (!task) return throwError(() => createAppError({ kind: 'not-found', userMessage: 'Actividad no encontrada' }));
    if (task.status !== dto.status) {
      const type = dto.status === 'completed' ? 'task_completed' : 'task_updated';
      this.record(state, type, `Cambiaste el estado de «${dto.name}»`, `${STATUS[task.status]} → ${STATUS[dto.status]}`);
    }
    Object.assign(task, this.fields(state, dto));
    return of(this.view(projectId));
  }

  override removeTask(projectId: string, taskId: string): Observable<ProjectWork> {
    const state = this.state(projectId);
    state.tasks = state.tasks.filter((t) => t.id !== taskId);
    return of(this.view(projectId));
  }

  override roles(projectId: string): Observable<readonly ProjectRole[]> {
    const { team, invitations } = this.state(projectId);
    const list =
      this.roleLists.get(projectId) ?? ROLES.map((name, i) => ({ id: `role-${i + 1}`, name, active: true, people: 0 }));
    this.roleLists.set(projectId, list);
    return of(list.map((r) => ({ ...r, people: [...team, ...invitations].filter((p) => p.role === r.name).length })));
  }

  override createRole(projectId: string, name: string): Observable<readonly ProjectRole[]> {
    const list = this.roleLists.get(projectId) ?? [];
    if (list.some((r) => r.name.toLowerCase() === name.toLowerCase())) {
      return throwError(() =>
        createAppError({ kind: 'conflict', userMessage: 'Ya existe un cargo con ese nombre en este proyecto' }),
      );
    }
    this.roleLists.set(projectId, [...list, { id: this.nextId('role'), name, active: true, people: 0 }]);
    return this.roles(projectId);
  }

  override updateRole(projectId: string, id: string, changes: ProjectRoleChanges): Observable<readonly ProjectRole[]> {
    const list = this.roleLists.get(projectId) ?? [];
    const before = list.find((r) => r.id === id)?.name;
    this.roleLists.set(projectId, list.map((r) => (r.id === id ? { ...r, ...changes } : r)));
    if (changes.name) {
      const name = changes.name;
      const state = this.state(projectId);
      state.team = state.team.map((m) => (m.role === before ? { ...m, role: name } : m));
      state.invitations = state.invitations.map((i) => (i.role === before ? { ...i, role: name } : i));
    }
    return this.roles(projectId);
  }

  override removeRole(projectId: string, id: string): Observable<readonly ProjectRole[]> {
    this.roleLists.set(projectId, (this.roleLists.get(projectId) ?? []).filter((r) => r.id !== id));
    return this.roles(projectId);
  }

  private view(projectId: string): ProjectWork {
    const { team, invitations, tasks, activities } = this.state(projectId);
    return toProjectWork({
      team: team.map((m) => ({ ...m, taskCount: tasks.filter((t) => t.memberId === m.id).length })),
      invitations,
      tasks,
      activities,
    });
  }

  private state(projectId: string): State {
    let state = this.byProject.get(projectId);
    if (!state) {
      const seed = PROJECTS_SEED.find((p) => p.id === projectId);
      const team = (seed?.team ?? []).map((m) => ({ id: m.id, userId: null, name: m.name, role: m.role, taskCount: 0 }));
      state = {
        team,
        invitations: [],
        tasks: (seed?.tasks ?? []).map((t) => ({
          id: t.id,
          name: t.name,
          memberId: team.find((m) => m.name === t.assignee)?.id ?? null,
          assignee: t.assignee,
          areaId: null,
          areaName: null,
          dueDate: t.dueDateIso ?? seed!.endDate,
          status: t.status,
          priority: t.priority ?? 'medium',
          description: t.description ?? null,
          estimatedMinutes: null,
        })),
        activities: [],
      };
      this.byProject.set(projectId, state);
    }
    return state;
  }

  private fields(state: State, dto: CreateProjectTaskDto) {
    let member = state.team.find((m) => m.id === dto.memberId || (dto.userId && m.userId === dto.userId));
    if (!member && dto.userId) {
      member = this.member({ userId: dto.userId, name: dto.assignee, role: 'Colaborador de campo' });
      state.team = [...state.team, member];
    }
    return {
      name: dto.name,
      memberId: member?.id ?? null,
      assignee: member?.name ?? null,
      areaId: dto.areaId ?? null,
      areaName: dto.areaName ?? null,
      dueDate: dto.dueDateIso,
      status: dto.status,
      priority: dto.priority ?? 'medium',
      description: dto.description ?? null,
      estimatedMinutes: null,
    };
  }

  private member(dto: SaveProjectTeamMemberDto) {
    return { id: this.nextId('tm'), userId: dto.userId ?? null, name: dto.name, role: dto.role, taskCount: 0 };
  }

  private record(state: State, type: State['activities'][number]['type'], title: string, detail: string): void {
    const event = { id: this.nextId('act'), type, title, detail, createdAt: new Date().toISOString() };
    state.activities = [event, ...state.activities].slice(0, 20);
  }

  private nextId(prefix: string): string {
    this.sequence += 1;
    return `${prefix}-mock-${this.sequence}`;
  }
}
