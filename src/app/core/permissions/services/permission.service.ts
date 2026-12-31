import { Injectable, computed, inject } from '@angular/core';

import { permissionsForRoles } from '@core/permissions/constants/role-permissions';
import type { Permission } from '@core/permissions/models/permission.model';
import { ROLE_PRIORITY, UserRole } from '@core/permissions/models/role.model';
import { SessionService } from '@core/auth/services/session.service';

/**
 * Resolución de permisos y roles del usuario activo.
 *
 * No guarda estado propio: deriva todo de `SessionService` (fuente única).
 * Expone tanto los permisos tipados del frontend como los códigos efectivos y
 * módulos devueltos por `GET /api/me/access` en `api-stos`.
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

  /** Permisos crudos devueltos por `/api/me/access` (`api-stos`). */
  readonly backendPermissions = computed<readonly string[]>(() =>
    typeof this.session.backendPermissions === 'function'
      ? this.session.backendPermissions()
      : [],
  );

  /** Módulos incluidos en el plan devueltos por `/api/me/access` (`api-stos`). */
  readonly backendModules = computed<readonly string[]>(() =>
    typeof this.session.backendModules === 'function' ? this.session.backendModules() : [],
  );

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

  /** Comprueba un permiso del catálogo de `api-stos` (ej. `invoices:create`). */
  hasBackendPermission(permission: string): boolean {
    return this.backendPermissions().includes(permission);
  }

  /**
   * Lo que puede hacer con un elemento concreto: la API informa en `actions` las acciones que valen en
   * su proyecto. Sin ese dato (copia sin conexión) decide el permiso general.
   */
  allows(item: { readonly actions?: readonly string[] } | null | undefined, permission: string): boolean {
    return item?.actions ? item.actions.includes(permission) : this.hasBackendPermission(permission);
  }

  /** Comprueba si el plan del tenant incluye el módulo indicado (ej. `sales`). */
  hasBackendModule(moduleCode: string): boolean {
    return this.backendModules().includes(moduleCode);
  }
}
