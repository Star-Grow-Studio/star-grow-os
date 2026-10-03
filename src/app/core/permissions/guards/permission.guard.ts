import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';

import type { Permission } from '@core/permissions/models/permission.model';
import { PermissionService } from '@core/permissions/services/permission.service';
import { APP_URLS } from '@shared/constants/route-paths';

/**
 * Restringe una ruta a quienes poseen TODOS los permisos indicados.
 *
 * Uso: `canActivate: [authGuard, permissionGuard([Permission.REPORT_MANAGE])]`.
 */
export function permissionGuard(permissions: readonly Permission[]): CanActivateFn {
  return () => {
    const permissionService = inject(PermissionService);
    const router = inject(Router);

    return permissionService.hasAllPermissions(permissions)
      ? true
      : router.createUrlTree([APP_URLS.forbidden]);
  };
}
