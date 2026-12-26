import { HttpContext, HttpContextToken } from '@angular/common/http';

/**
 * Banderas de contexto HTTP.
 *
 * Permiten que cada petición declare de forma explícita cómo debe tratarla la
 * cadena de interceptores, sin acoplarse a URLs ni a "magic strings".
 */

/** Omite la cabecera de autenticación (login, refresh, recursos públicos). */
export const SKIP_AUTH = new HttpContextToken<boolean>(() => false);

/** Evita reintentos infinitos tras renovar el access token ante un 401. */
export const SKIP_AUTH_REFRESH = new HttpContextToken<boolean>(() => false);

/** Omite la cabecera de identificación del tenant. */
export const SKIP_TENANT = new HttpContextToken<boolean>(() => false);

/** No muestra notificación al usuario si la petición falla. */
export const SILENT_ERROR = new HttpContextToken<boolean>(() => false);

/** Exige la respuesta del servidor: sin red falla en vez de usar la copia guardada. */
export const NO_COPY = new HttpContextToken<boolean>(() => false);

/** Opciones admitidas por `createHttpContext`. */
export interface HttpContextOptions {
  readonly skipAuth?: boolean;
  readonly skipAuthRefresh?: boolean;
  readonly skipTenant?: boolean;
  readonly silentError?: boolean;
  readonly noCopy?: boolean;
}

/**
 * Construye el `HttpContext` de una petición a partir de opciones legibles.
 * Evita repetir la manipulación del contexto en cada servicio.
 */
export function createHttpContext(options: HttpContextOptions): HttpContext {
  const context = new HttpContext();

  if (options.skipAuth) {
    context.set(SKIP_AUTH, true);
  }

  if (options.skipAuthRefresh) {
    context.set(SKIP_AUTH_REFRESH, true);
  }

  if (options.skipTenant) {
    context.set(SKIP_TENANT, true);
  }

  if (options.silentError) {
    context.set(SILENT_ERROR, true);
  }

  if (options.noCopy) {
    context.set(NO_COPY, true);
  }

  return context;
}
