import { Injectable, computed, inject, signal } from '@angular/core';
import { tap, type Observable } from 'rxjs';

import { API_ROUTES } from '@core/http/api-routes';
import { ApiService } from '@core/http/api.service';

import type { GroupDraft, GroupPerson, GroupsOverview } from '../models/group.model';

const SILENT = { silentError: true } as const;

/** Grupos de permisos de la empresa. Cada cambio responde con el estado completo. */
@Injectable({ providedIn: 'root' })
export class GroupsService {
  private readonly api = inject(ApiService);
  private readonly routes = API_ROUTES.groups;

  private readonly overview = signal<GroupsOverview>({
    modules: [],
    groups: [],
    projects: [],
    canCreate: false,
  });
  readonly groups = computed(() => this.overview().groups);
  readonly modules = computed(() => this.overview().modules);
  readonly projects = computed(() => this.overview().projects);
  readonly canCreate = computed(() => this.overview().canCreate);

  load(): Observable<GroupsOverview> {
    return this.keep(this.api.get<GroupsOverview>(this.routes.list, SILENT));
  }

  people(): Observable<readonly GroupPerson[]> {
    return this.api.get<GroupPerson[]>('/collaborators', SILENT);
  }

  create(draft: GroupDraft): Observable<GroupsOverview> {
    return this.keep(this.api.post<GroupsOverview>(this.routes.list, draft, SILENT));
  }

  update(id: string, draft: GroupDraft): Observable<GroupsOverview> {
    return this.keep(this.api.patch<GroupsOverview>(this.routes.one(id), draft, SILENT));
  }

  changeMembers(id: string, add: readonly string[], remove: readonly string[]): Observable<GroupsOverview> {
    return this.keep(this.api.put<GroupsOverview>(this.routes.members(id), { add, remove }, SILENT));
  }

  remove(id: string): Observable<void> {
    return this.api
      .delete<void>(this.routes.one(id), SILENT)
      .pipe(tap(() => this.overview.update((o) => ({ ...o, groups: o.groups.filter((g) => g.id !== id) }))));
  }

  private keep(request: Observable<GroupsOverview>): Observable<GroupsOverview> {
    return request.pipe(tap((overview) => this.overview.set(overview)));
  }
}
