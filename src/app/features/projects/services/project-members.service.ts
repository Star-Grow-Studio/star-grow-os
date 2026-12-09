import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { API_ROUTES } from '@core/http/api-routes';
import { ApiService } from '@core/http/api.service';

export interface ProjectMember {
  readonly userId: string;
  readonly name: string;
  readonly email: string;
  readonly role: string;
  readonly assigned: boolean;
}

/** Responsables y colaboradores asignados a un proyecto. */
@Injectable({ providedIn: 'root' })
export class ProjectMembersService {
  private readonly api = inject(ApiService);

  list(projectId: string): Observable<ProjectMember[]> {
    return this.api.get<ProjectMember[]>(API_ROUTES.projects.members(projectId));
  }

  save(projectId: string, userIds: readonly string[]): Observable<ProjectMember[]> {
    return this.api.put<ProjectMember[]>(
      API_ROUTES.projects.members(projectId),
      { userIds },
      { silentError: true },
    );
  }
}
