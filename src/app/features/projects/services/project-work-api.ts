import type { Observable } from 'rxjs';

import type {
  CreateProjectTaskDto,
  ProjectRole,
  ProjectTask,
  ProjectWork,
  SaveProjectTeamMemberDto,
} from '../models/project.model';

/** Lo que versiones anteriores guardaban en el navegador. */
export interface LegacyWork {
  readonly team: readonly { readonly name: string; readonly role: string }[];
  readonly tasks: readonly Pick<
    ProjectTask,
    'name' | 'assignee' | 'dueDateIso' | 'status' | 'priority' | 'description' | 'areaId'
  >[];
}

export interface TeamInvitationDto {
  readonly email: string;
  readonly role: string;
}

export interface TeamInvitationResult {
  readonly work: ProjectWork;
  /** `false`: el correo no salió. `null`: ya tenía una invitación pendiente y no se envió otra. */
  readonly emailSent: boolean | null;
}

/**
 * Puerto de equipo, tareas, actividad y tipos de colaborador. Cada escritura devuelve el
 * estado completo del proyecto, con la actividad que registró el servidor.
 */
export abstract class ProjectWorkApi {
  abstract load(projectId: string): Observable<ProjectWork>;
  /** No tiene efecto si el proyecto ya tuvo equipo o tareas en el servidor. */
  abstract importLegacy(projectId: string, legacy: LegacyWork): Observable<ProjectWork>;
  abstract saveTeam(projectId: string, members: readonly SaveProjectTeamMemberDto[]): Observable<ProjectWork>;
  abstract invite(projectId: string, invitation: TeamInvitationDto): Observable<TeamInvitationResult>;
  /** Devuelve si el correo salió. */
  abstract resendInvitation(invitationId: string): Observable<boolean>;
  abstract removeInvitation(projectId: string, invitationId: string): Observable<ProjectWork>;
  abstract createTasks(projectId: string, tasks: readonly CreateProjectTaskDto[]): Observable<ProjectWork>;
  abstract updateTask(projectId: string, taskId: string, task: CreateProjectTaskDto): Observable<ProjectWork>;
  abstract removeTask(projectId: string, taskId: string): Observable<ProjectWork>;

  abstract roles(): Observable<readonly ProjectRole[]>;
  abstract createRole(name: string): Observable<ProjectRole>;
  abstract updateRole(id: string, changes: { name?: string; active?: boolean }): Observable<ProjectRole>;
}
