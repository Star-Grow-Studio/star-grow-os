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
  type TeamInvitationDto,
  type TeamInvitationResult,
} from './project-work-api';

/** Equipo, tareas y actividad de los proyectos, y los tipos de colaborador de la empresa. */
@Injectable({ providedIn: 'root' })
export class ProjectWorkService {
  private readonly api = inject(ProjectWorkApi);
  private readonly storage = inject(StorageService, { optional: true });

  private readonly byProject = signal<Readonly<Record<string, ProjectWork>>>({});
  private readonly _roles = signal<readonly ProjectRole[]>([]);

  /** Todos los tipos, también los desactivados. */
  readonly roles = this._roles.asReadonly();
  readonly activeRoles = computed(() => this._roles().filter((role) => role.active));

  /** El tipo preferido si sigue activo; si no, el primero disponible. */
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

  loadRoles(): Observable<readonly ProjectRole[]> {
    return this.api.roles().pipe(tap((roles) => this._roles.set(roles)));
  }

  createRole(name: string): Observable<ProjectRole> {
    return this.api.createRole(name).pipe(tap((role) => this._roles.update((roles) => [...roles, role])));
  }

  updateRole(id: string, changes: { name?: string; active?: boolean }): Observable<ProjectRole> {
    const before = this._roles().find((role) => role.id === id)?.name.toLowerCase();
    return this.api.updateRole(id, changes).pipe(
      tap((updated) => {
        this._roles.update((roles) => roles.map((role) => (role.id === id ? updated : role)));
        // El servidor ya renombró el rol en los equipos: se refleja en lo que está a la vista.
        this.byProject.update((all) =>
          Object.fromEntries(
            Object.entries(all).map(([projectId, work]) => [
              projectId,
              {
                ...work,
                team: work.team.map((m) => (m.role.toLowerCase() === before ? { ...m, role: updated.name } : m)),
              },
            ]),
          ),
        );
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
