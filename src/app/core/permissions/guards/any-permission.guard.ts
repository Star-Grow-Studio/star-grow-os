import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';

import type { Permission } from '@core/permissions/models/permission.model';
import { PermissionService } from '@core/permissions/services/permission.service';
import { APP_URLS } from '@shared/constants/route-paths';

/** Restringe una ruta a quienes poseen AL MENOS UNO de los permisos indicados. */
export function anyPermissionGuard(
  permissions: readonly Permission[],
  otherwise: string = APP_URLS.forbidden,
): CanActivateFn {
  return () =>
    inject(PermissionService).hasAnyPermission(permissions) ||
    inject(Router).createUrlTree([otherwise]);
}
