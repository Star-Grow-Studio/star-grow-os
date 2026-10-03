import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';

import type { UserRole } from '@core/permissions/models/role.model';
import { PermissionService } from '@core/permissions/services/permission.service';
import { APP_URLS } from '@shared/constants/route-paths';

/**
 * Restringe una ruta a determinados roles.
 *
 * Uso: `canActivate: [authGuard, roleGuard([UserRole.PLATFORM_ADMIN])]`.
 * Asume que `authGuard` ya garantizó que hay sesión; sólo evalúa el rol.
 */
export function roleGuard(roles: readonly UserRole[]): CanActivateFn {
  return () => {
    const permissionService = inject(PermissionService);
    const router = inject(Router);

    return permissionService.hasAnyRole(roles)
      ? true
      : router.createUrlTree([APP_URLS.forbidden]);
  };
}
