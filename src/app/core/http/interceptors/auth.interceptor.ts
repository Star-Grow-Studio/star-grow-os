import { inject } from '@angular/core';
import type { HttpInterceptorFn } from '@angular/common/http';

import { SessionService } from '@core/auth/services/session.service';
import { SKIP_AUTH } from '@core/http/http-context.tokens';

/**
 * Añade la cabecera `Authorization` cuando existe una sesión activa.
 * Las peticiones que no deben llevar token lo declaran con `SKIP_AUTH`.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const session = inject(SessionService);

  if (request.context.get(SKIP_AUTH)) {
    return next(request);
  }

  const token = session.accessToken();

  if (!token) {
    return next(request);
  }

  return next(
    request.clone({
      setHeaders: { Authorization: `Bearer ${token}` },
    }),
  );
};

