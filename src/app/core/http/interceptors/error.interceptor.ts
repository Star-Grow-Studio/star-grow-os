import { inject } from '@angular/core';
import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

import { SessionService } from '@core/auth/services/session.service';
import { AppErrorHandlerService } from '@core/error-handler/services/app-error-handler.service';
import { SILENT_ERROR, SKIP_AUTH } from '@core/http/http-context.tokens';
import { ConnectionService } from '@core/offline/connection.service';
import { APP_URLS, ROUTE_PATHS } from '@shared/constants/route-paths';

/**
 * Manejo transversal de errores HTTP.
 *
 * Normaliza cualquier fallo a `AppError`, lo registra y decide si se comunica
 * al usuario. Ante un `401` definitivo (sin posibilidad de refresh) cierra la
 * sesión local y redirige al login; ante `403 PASSWORD_CHANGE_REQUIRED` o
 * contexto pendiente redirige al paso correspondiente.
 */
export const errorInterceptor: HttpInterceptorFn = (request, next) => {
  const errorHandler = inject(AppErrorHandlerService);
  const session = inject(SessionService);
  const router = inject(Router);
  const connection = inject(ConnectionService);

  return next(request).pipe(
    catchError((error: unknown) => {
      const appError = errorHandler.handle(error, {
        // Sin conexión ya lo dice el aviso fijo, y una pantalla puede consultar datos de apoyo que los
        // grupos de la persona no incluyen: una alerta por cada consulta solo estorba.
        silent:
          request.context.get(SILENT_ERROR) ||
          (request.method === 'GET' &&
            (connection.offline() || (error instanceof HttpErrorResponse && error.status === 403))),
      });

      if (appError.kind === 'unauthorized' && !request.context.get(SKIP_AUTH)) {
        session.clear();
        redirectTo(router, APP_URLS.auth.login);
      } else if (appError.kind === 'forbidden') {
        if (appError.code === 'PASSWORD_CHANGE_REQUIRED') {
          redirectTo(router, APP_URLS.auth.changePassword);
        } else if (appError.technicalMessage === 'Debes seleccionar un contexto') {
          redirectTo(router, APP_URLS.auth.selectContext);
        }
      }

      // Se propaga el error normalizado: los consumidores siempre reciben AppError.
      return throwError(() => appError);
    }),
  );
};

/** Redirige evitando bucles si ya estamos dentro del área de autenticación. */
function redirectTo(router: Router, targetUrl: string): void {
  if (router.url.startsWith(`/${ROUTE_PATHS.auth}`)) {
    return;
  }

  void router.navigateByUrl(targetUrl);
}
