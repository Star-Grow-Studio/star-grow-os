import { Injectable, inject } from '@angular/core';
import { map, type Observable } from 'rxjs';

import { API_ROUTES } from '@core/http/api-routes';
import { ApiService } from '@core/http/api.service';

/** Persona real del tenant disponible para el equipo de trabajo de un proyecto. */
export interface TeamDirectoryPerson {
  readonly id: string;
  readonly name: string;
  readonly role: string;
}

/** Respuesta paginada de `GET /users` con los campos que usa el directorio. */
interface MemberListDto {
  readonly items: readonly {
    readonly userId: string;
    readonly firstName: string;
    readonly lastName: string;
    readonly groups: readonly { readonly name: string }[];
    readonly status: 'active' | 'inactive';
  }[];
}

/**
 * Directorio de personas del tenant (`GET /users`, permiso `users:read`).
 *
 * Única fuente del drawer de equipo: no hay datos fijos en el cliente. Los
 * errores quedan silenciados porque el drawer muestra su propio estado.
 */
@Injectable({ providedIn: 'root' })
export class ProjectTeamDirectoryService {
  private readonly api = inject(ApiService);

  list(): Observable<readonly TeamDirectoryPerson[]> {
    return this.api
      .get<MemberListDto>(API_ROUTES.users.list, { params: { limit: 200 }, silentError: true })
      .pipe(
        map((page) =>
          page.items
            .filter((member) => member.status === 'active')
            .map((member) => ({
              id: member.userId,
              name: `${member.firstName} ${member.lastName}`.replace(/\s+/g, ' ').trim(),
              role: member.groups.map((group) => group.name).join(', ') || 'Sin grupo',
            })),
        ),
      );
  }
}
