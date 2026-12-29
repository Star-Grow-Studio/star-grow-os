import { Injectable, computed, inject, signal } from '@angular/core';
import { catchError, map, of, switchMap, tap, type Observable } from 'rxjs';

import { StorageService, STORAGE_KEYS } from '@core/storage';

import type {
  CreateProjectTaskDto,
  ProjectRole,
  ProjectWork,
  SaveProjectTeamMemberDto,
} from '../models/project.model';
import {
  ProjectWorkApi,
  type LegacyWork,
  type ProjectRoleChanges,
  type TeamInvitationDto,
  type TeamInvitationResult,
} from './project-work-api';

/** Equipo, tareas y actividad de los proyectos, y sus cargos. */
@Injectable({ providedIn: 'root' })
export class ProjectWorkService {
  private readonly api = inject(ProjectWorkApi);
  private readonly storage = inject(StorageService, { optional: true });

  private readonly byProject = signal<Readonly<Record<string, ProjectWork>>>({});
  private readonly rolesOf = signal<{ readonly projectId: string; readonly list: readonly ProjectRole[] } | null>(null);

  /** Cargos del último proyecto pedido, también los desactivados. */
  readonly roles = computed<readonly ProjectRole[]>(() => this.rolesOf()?.list ?? []);
  readonly activeRoles = computed(() => this.roles().filter((role) => role.active));

  /** El cargo preferido si sigue activo; si no, el primero disponible. */
  defaultRole(preferred = 'Colaborador de campo'): string {
    const names = this.activeRoles().map((role) => role.name);
    return names.includes(preferred) ? preferred : (names[0] ?? preferred);
  }

  /** `undefined` si aún no se ha cargado. */
  workOf(projectId: string): ProjectWork | undefined {
    return this.byProject()[projectId];
  }

  load(projectId: string): Observable<ProjectWork> {
    return this.keep(projectId, this.api.load(projectId));
  }

  /**
   * Pasa al servidor el equipo y las tareas que versiones anteriores dejaron en este navegador.
   * Si falla, se conservan aquí para intentarlo la próxima vez.
   */
  importLegacy(projectId: string): Observable<void> {
    const stored = this.legacy();
    const legacy = stored[projectId];
    const work = this.workOf(projectId);
    const team = legacy?.team ?? [];
    const tasks = legacy?.tasks ?? [];
    if (!work || work.team.length || work.tasks.length || (!team.length && !tasks.length)) return of(undefined);

    return this.keep(projectId, this.api.importLegacy(projectId, { team, tasks })).pipe(
      tap(() => {
        const { [projectId]: _moved, ...rest } = stored;
        this.storage?.write(STORAGE_KEYS.projectExtras, rest);
      }),
      map(() => undefined),
      catchError(() => of(undefined)),
    );
  }

  saveTeam(projectId: string, members: readonly SaveProjectTeamMemberDto[]): Observable<ProjectWork> {
    return this.keep(projectId, this.api.saveTeam(projectId, members));
  }

  invite(projectId: string, invitation: TeamInvitationDto): Observable<TeamInvitationResult> {
    return this.api.invite(projectId, invitation).pipe(tap(({ work }) => this.store(projectId, work)));
  }

  /** Renueva el enlace y su vencimiento. Devuelve si el correo salió. */
  resendInvitation(projectId: string, invitationId: string): Observable<boolean> {
    return this.api.resendInvitation(invitationId).pipe(
      switchMap((sent) =>
        this.load(projectId).pipe(
          map(() => sent),
          catchError(() => of(sent)),
        ),
      ),
    );
  }

  removeInvitation(projectId: string, invitationId: string): Observable<ProjectWork> {
    return this.keep(projectId, this.api.removeInvitation(projectId, invitationId));
  }

  createTasks(projectId: string, tasks: readonly CreateProjectTaskDto[]): Observable<ProjectWork> {
    return this.keep(projectId, this.api.createTasks(projectId, tasks));
  }

  updateTask(projectId: string, taskId: string, task: CreateProjectTaskDto): Observable<ProjectWork> {
    return this.keep(projectId, this.api.updateTask(projectId, taskId, task));
  }

  removeTask(projectId: string, taskId: string): Observable<ProjectWork> {
    return this.keep(projectId, this.api.removeTask(projectId, taskId));
  }

  loadRoles(projectId: string): Observable<readonly ProjectRole[]> {
    // Nunca se ofrecen los de otro proyecto mientras llegan los de este.
    if (this.rolesOf()?.projectId !== projectId) this.rolesOf.set({ projectId, list: [] });
    return this.keepRoles(projectId, this.api.roles(projectId));
  }

  createRole(projectId: string, name: string): Observable<readonly ProjectRole[]> {
    return this.keepRoles(projectId, this.api.createRole(projectId, name));
  }

  removeRole(projectId: string, id: string): Observable<readonly ProjectRole[]> {
    return this.keepRoles(projectId, this.api.removeRole(projectId, id));
  }

  updateRole(projectId: string, id: string, changes: ProjectRoleChanges): Observable<readonly ProjectRole[]> {
    const before = this.roles().find((role) => role.id === id)?.name.toLowerCase();
    return this.keepRoles(projectId, this.api.updateRole(projectId, id, changes)).pipe(
      tap((roles) => {
        const name = roles.find((role) => role.id === id)?.name;
        const work = this.workOf(projectId);
        if (!name || !work) return;
        // El servidor ya lo renombró en el equipo y las invitaciones: se refleja en lo que está a la vista.
        const rename = <T extends { readonly role: string }>(items: readonly T[]) =>
          items.map((item) => (item.role.toLowerCase() === before ? { ...item, role: name } : item));
        this.store(projectId, { ...work, team: rename(work.team), invitations: rename(work.invitations) });
      }),
    );
  }

  private keepRoles(
    projectId: string,
    request: Observable<readonly ProjectRole[]>,
  ): Observable<readonly ProjectRole[]> {
    return request.pipe(
      tap((list) => {
        if (this.rolesOf()?.projectId === projectId) this.rolesOf.set({ projectId, list });
      }),
    );
  }

  private keep(projectId: string, request: Observable<ProjectWork>): Observable<ProjectWork> {
    return request.pipe(tap((work) => this.store(projectId, work)));
  }

  private store(projectId: string, work: ProjectWork): void {
    this.byProject.update((all) => ({ ...all, [projectId]: work }));
  }

  private legacy(): Record<string, Partial<LegacyWork> | undefined> {
    const stored = this.storage?.read<Record<string, Partial<LegacyWork>>>(STORAGE_KEYS.projectExtras);
    return stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {};
  }
}
