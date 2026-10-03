import { Injectable, computed, inject } from '@angular/core';

import { permissionsForRoles } from '@core/permissions/constants/role-permissions';
import type { Permission } from '@core/permissions/models/permission.model';
import { ROLE_PRIORITY, UserRole } from '@core/permissions/models/role.model';
import { SessionService } from '@core/auth/services/session.service';

/**
 * Resolución de permisos y roles del usuario activo.
 *
 * No guarda estado propio: deriva todo de `SessionService` (fuente única).
 * Si la API no envía permisos, se aplica la matriz por defecto de roles.
 */
@Injectable({ providedIn: 'root' })
export class PermissionService {
  private readonly session = inject(SessionService);

  /** Roles del usuario activo. */
  readonly roles = this.session.roles;

  /** Permisos efectivos (explícitos de la API o derivados del rol). */
  readonly permissions = computed<readonly Permission[]>(() => {
    const explicit = this.session.permissions();

    return explicit.length > 0 ? explicit : permissionsForRoles(this.session.roles());
  });

  /** Rol principal (el de mayor privilegio) del usuario activo. */
  readonly primaryRole = computed<UserRole | null>(() => {
    const roles = this.roles();

    return ROLE_PRIORITY.find((role) => roles.includes(role)) ?? null;
  });

  /** `true` si el usuario es administrador de la plataforma. */
  readonly isPlatformAdmin = computed(() => this.roles().includes(UserRole.PLATFORM_ADMIN));

  /** `true` si alguno de los roles indicados está presente. */
  hasAnyRole(roles: readonly UserRole[]): boolean {
    return roles.some((role) => this.roles().includes(role));
  }

  /** `true` si posee al menos uno de los permisos indicados. */
  hasAnyPermission(permissions: readonly Permission[]): boolean {
    return permissions.some((permission) => this.permissions().includes(permission));
  }

  /** `true` si posee todos los permisos indicados. */
  hasAllPermissions(permissions: readonly Permission[]): boolean {
    return permissions.every((permission) => this.permissions().includes(permission));
  }
}
