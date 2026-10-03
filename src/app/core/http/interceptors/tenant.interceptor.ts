import { inject } from '@angular/core';
import type { HttpInterceptorFn } from '@angular/common/http';

import { AppConfigService } from '@core/config/services/app-config.service';
import { SKIP_TENANT } from '@core/http/http-context.tokens';
import { TenantService } from '@core/tenant/services/tenant.service';

/**
 * Identifica el tenant en cada petición mediante la cabecera configurada.
 *
 * Importante: es una ayuda de enrutamiento para el backend, NO un mecanismo de
 * seguridad. El aislamiento real de datos por tenant se implementa y valida en
 * la API (NestJS + PostgreSQL).
 */
export const tenantInterceptor: HttpInterceptorFn = (request, next) => {
  const tenant = inject(TenantService);
  const config = inject(AppConfigService);

  if (request.context.get(SKIP_TENANT)) {
    return next(request);
  }

  const slug = tenant.tenantSlug();

  if (!slug) {
    return next(request);
  }

  return next(
    request.clone({
      setHeaders: { [config.tenantHeaderName]: slug },
    }),
  );
};
