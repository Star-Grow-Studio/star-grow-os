import { Injectable, inject } from '@angular/core';
import { map, type Observable } from 'rxjs';

import { API_ROUTES } from '@core/http/api-routes';
import { ApiService } from '@core/http/api.service';

import type {
  CreateProjectTaskDto,
  ProjectRole,
  ProjectWork,
  SaveProjectTeamMemberDto,
} from '../models/project.model';
import { UNASSIGNED_LABEL, toProjectWork, type ProjectWorkDto } from '../utils/project-work.util';
import {
  ProjectWorkApi,
  type LegacyWork,
  type ProjectRoleChanges,
  type TeamInvitationDto,
  type TeamInvitationResult,
} from './project-work-api';

/** El formulario muestra el motivo exacto del rechazo; el interceptor no debe avisar además. */
const SILENT = { silentError: true };
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

@Injectable()
export class HttpProjectWorkApi extends ProjectWorkApi {
  private readonly api = inject(ApiService);
  private readonly routes = API_ROUTES.projects;

  override load(projectId: string): Observable<ProjectWork> {
    return this.api.get<ProjectWorkDto>(this.routes.work(projectId)).pipe(map(toProjectWork));
  }

  override importLegacy(projectId: string, { team, tasks }: LegacyWork): Observable<ProjectWork> {
    const today = new Date().toLocaleDateString('sv');
    const body = {
      members: team.map(({ name, role }) => ({ name, role })),
      tasks: tasks.map((t) => ({
        name: t.name,
        assignee: t.assignee && t.assignee !== UNASSIGNED_LABEL ? t.assignee : undefined,
        areaId: t.areaId,
        dueDate: ISO_DAY.test(t.dueDateIso ?? '') ? t.dueDateIso : today,
        status: t.status,
        priority: t.priority,
        description: t.description,
      })),
    };
    return this.api.post<ProjectWorkDto>(this.routes.workImport(projectId), body, SILENT).pipe(map(toProjectWork));
  }

  override saveTeam(projectId: string, members: readonly SaveProjectTeamMemberDto[]): Observable<ProjectWork> {
    // Basta un identificador: el nombre solo se envía para personas externas nuevas.
    const body = {
      members: members.map(({ id, userId, name, role }) =>
        id ? { id, role } : userId ? { userId, role } : { name, role },
      ),
    };
    return this.api.put<ProjectWorkDto>(this.routes.team(projectId), body, SILENT).pipe(map(toProjectWork));
  }

  override invite(projectId: string, invitation: TeamInvitationDto): Observable<TeamInvitationResult> {
    return this.api
      .post<ProjectWorkDto & { emailSent: boolean | null }>(this.routes.teamInvitations(projectId), invitation, SILENT)
      .pipe(map((dto) => ({ work: toProjectWork(dto), emailSent: dto.emailSent })));
  }

  override resendInvitation(invitationId: string): Observable<boolean> {
    return this.api
      .post<{ emailSent: boolean }>(this.routes.resendInvitation(invitationId), {}, SILENT)
      .pipe(map((result) => result.emailSent));
  }

  override removeInvitation(projectId: string, invitationId: string): Observable<ProjectWork> {
    return this.api
      .delete<ProjectWorkDto>(this.routes.teamInvitation(projectId, invitationId), SILENT)
      .pipe(map(toProjectWork));
  }

  override createTasks(projectId: string, tasks: readonly CreateProjectTaskDto[]): Observable<ProjectWork> {
    return this.api
      .post<ProjectWorkDto>(this.routes.tasks(projectId), { tasks: tasks.map(toTaskBody) }, SILENT)
      .pipe(map(toProjectWork));
  }

  override updateTask(projectId: string, taskId: string, task: CreateProjectTaskDto): Observable<ProjectWork> {
    return this.api
      .patch<ProjectWorkDto>(this.routes.task(projectId, taskId), toTaskBody(task), SILENT)
      .pipe(map(toProjectWork));
  }

  override removeTask(projectId: string, taskId: string): Observable<ProjectWork> {
    return this.api.delete<ProjectWorkDto>(this.routes.task(projectId, taskId), SILENT).pipe(map(toProjectWork));
  }

  override roles(projectId: string): Observable<readonly ProjectRole[]> {
    return this.api.get<ProjectRole[]>(this.routes.roles(projectId), SILENT);
  }

  override createRole(projectId: string, name: string): Observable<readonly ProjectRole[]> {
    return this.api.post<ProjectRole[]>(this.routes.roles(projectId), { name }, SILENT);
  }

  override updateRole(projectId: string, id: string, changes: ProjectRoleChanges): Observable<readonly ProjectRole[]> {
    return this.api.patch<ProjectRole[]>(this.routes.role(projectId, id), changes, SILENT);
  }

  override removeRole(projectId: string, id: string): Observable<readonly ProjectRole[]> {
    return this.api.delete<ProjectRole[]>(this.routes.role(projectId, id), SILENT);
  }
}

function toTaskBody(task: CreateProjectTaskDto) {
  return {
    name: task.name,
    memberId: task.memberId ?? null,
    userId: task.userId ?? null,
    areaId: task.areaId ?? null,
    dueDate: task.dueDateIso,
    status: task.status,
    priority: task.priority ?? 'medium',
    description: task.description ?? null,
  };
}
