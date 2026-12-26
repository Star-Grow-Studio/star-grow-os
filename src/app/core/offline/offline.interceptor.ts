import { HttpErrorResponse, HttpResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { NEVER, catchError, filter, from, mergeMap, of, race, switchMap, tap, throwError, timer } from 'rxjs';

import { AppConfigService } from '@core/config/services/app-config.service';
import { NO_COPY, SKIP_AUTH } from '@core/http/http-context.tokens';
import { isAppError } from '@shared/models/app-error.model';

import { ConnectionService, isUnreachable } from './connection.service';
import { OfflineStore, type SavedResponse } from './offline-store.service';

/** Con señal débil la petición puede no fallar nunca: pasado este tiempo se muestra la copia. */
const PATIENCE_MS = 10_000;
/** La sesión y la cuenta siempre se deciden con el servidor; el paquete se guarda por partes. */
const NEVER_SAVED = /^\/(?:auth|me|push|assignments\/offline-pack)(?:[/?]|$)/;

/**
 * Consulta sin conexión: guarda cada lectura de la empresa y, si la API no responde,
 * devuelve la última copia. Las pantallas no se enteran; el aviso lo da `ConnectionService`.
 */
export const offlineInterceptor: HttpInterceptorFn = (request, next) => {
  const api = inject(AppConfigService).apiUrlFor('/').replace(/\/$/, '');
  if (!request.url.startsWith(`${api}/`)) return next(request);

  const connection = inject(ConnectionService);
  const store = inject(OfflineStore);
  const url = request.urlWithParams;
  const owner =
    request.method === 'GET' &&
    request.responseType === 'json' &&
    !request.context.get(SKIP_AUTH) &&
    !NEVER_SAVED.test(url.slice(api.length))
      ? store.owner()
      : null;

  const network = next(request).pipe(
    tap({
      next: (event) => {
        if (!(event instanceof HttpResponse)) return;
        connection.answered(url);
        if (owner) void store.save(owner, url, event.body);
      },
      error: (error: unknown) => {
        if (failedToConnect(error)) connection.lost();
        else connection.answered();
      },
    }),
  );
  if (!owner || request.context.get(NO_COPY)) return network;

  const show = (saved: SavedResponse) => {
    connection.servedCopy(url, saved.savedAt);
    return of(new HttpResponse({ body: saved.body, status: 200, url }));
  };

  return race(
    network.pipe(
      filter((event) => event instanceof HttpResponse),
      catchError((error: unknown) =>
        failedToConnect(error)
          ? from(store.read(owner, url)).pipe(mergeMap((saved) => (saved ? show(saved) : throwError(() => error))))
          : throwError(() => error),
      ),
    ),
    timer(PATIENCE_MS).pipe(
      switchMap(() => store.read(owner, url)),
      // Sin copia no hay nada que mostrar: se sigue esperando a la red.
      switchMap((saved) => (saved ? show(saved) : NEVER)),
    ),
  );
};

/** El fallo puede venir crudo o ya normalizado por la renovación de la sesión. */
function failedToConnect(error: unknown): boolean {
  if (error instanceof HttpErrorResponse) return isUnreachable(error.status);
  return isAppError(error) && error.kind === 'network';
}
