import { inject } from '@angular/core';
import type { CanActivateFn } from '@angular/router';
import { Router } from '@angular/router';

import { TenantService } from '@core/tenant/services/tenant.service';
import { APP_URLS } from '@shared/constants/route-paths';

/**
 * Garantiza que el área privada se active con un tenant cargado.
 *
 * Responsabilidad única: comprobar el contexto del tenant. Si aún no está
 * cargado lo solicita; si la carga falla redirige a la vista informativa.
 * No valida autenticación (lo hace `authGuard`).
 */
export const tenantGuard: CanActivateFn = async () => {
  const tenantService = inject(TenantService);
  const router = inject(Router);

  if (tenantService.isLoaded()) {
    return true;
  }

  try {
    await tenantService.loadTenant();

    return true;
  } catch {
    return router.createUrlTree([APP_URLS.tenantUnavailable]);
  }
};
