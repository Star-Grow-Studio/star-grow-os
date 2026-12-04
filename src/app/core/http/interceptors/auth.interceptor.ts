import { HttpErrorResponse, type HttpInterceptorFn, type HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';

import { AuthService } from '@core/auth/services/auth.service';
import { SessionService } from '@core/auth/services/session.service';
import { SKIP_AUTH, SKIP_AUTH_REFRESH } from '@core/http/http-context.tokens';

/**
 * Añade la cabecera `Authorization` cuando existe una sesión activa y gestiona
 * la renovación automática en vuelo único (`refreshOnce`) ante un `401`.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const session = inject(SessionService);
  const auth = inject(AuthService);

  if (request.context.get(SKIP_AUTH)) {
    return next(request);
  }

  const attachToken = (req: HttpRequest<unknown>): HttpRequest<unknown> => {
    const token = session.accessToken();
    return token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
  };

  return next(attachToken(request)).pipe(
    catchError((error: unknown) => {
      if (
        !(error instanceof HttpErrorResponse) ||
        error.status !== 401 ||
        request.context.get(SKIP_AUTH_REFRESH) ||
        !session.refreshToken()
      ) {
        return throwError(() => error);
      }

      return auth.refreshOnce().pipe(
        switchMap(() => {
          const retried = attachToken(request).clone({
            context: request.context.set(SKIP_AUTH_REFRESH, true),
          });
          return next(retried);
        }),
      );
    }),
  );
};
