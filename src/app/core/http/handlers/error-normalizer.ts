import { HttpErrorResponse, HttpStatusCode } from '@angular/common/http';

import { isApiErrorResponse } from '@core/http/models/api-error.model';
import { createAppError, isAppError, type AppError, type AppErrorKind } from '@shared/models/app-error.model';

const USER_MESSAGES: Readonly<Record<AppErrorKind, string>> = {
  network: 'No pudimos conectar con el servicio. Revisa tu conexión e inténtalo de nuevo.',
  unauthorized: 'Tu sesión expiró. Inicia sesión nuevamente para continuar.',
  forbidden: 'No tienes permisos para realizar esta acción.',
  'not-found': 'No encontramos la información solicitada.',
  conflict: 'La operación no se pudo completar porque la información cambió. Actualiza e inténtalo de nuevo.',
  validation: 'Revisa los datos ingresados e inténtalo de nuevo.',
  server: 'Ocurrió un error en el servidor. Inténtalo de nuevo en unos minutos.',
  client: 'No pudimos completar la operación.',
  'tenant-unavailable': 'La empresa solicitada no está disponible en este momento.',
  unknown: 'Ocurrió un error inesperado. Inténtalo de nuevo.',
};

/**
 * Traduce cualquier error a un `AppError` normalizado.
 *
 * Es el ÚNICO punto donde se decide qué mensaje ve el usuario y qué detalle se
 * registra, evitando que cada feature invente su propio manejo de errores.
 */
export function toAppError(error: unknown): AppError {
  if (isAppError(error)) {
    return error;
  }

  if (error instanceof HttpErrorResponse) {
    return mapHttpErrorToAppError(error);
  }

  if (error instanceof Error) {
    return createAppError({
      kind: 'unknown',
      userMessage: USER_MESSAGES.unknown,
      technicalMessage: error.message,
      cause: error,
    });
  }

  return createAppError({
    kind: 'unknown',
    userMessage: USER_MESSAGES.unknown,
    technicalMessage: String(error),
    cause: error,
  });
}

/** Normaliza una respuesta HTTP de error. */
export function mapHttpErrorToAppError(response: HttpErrorResponse): AppError {
  const kind = resolveKind(response.status);
  const payload = isApiErrorResponse(response.error) ? response.error : null;
  const rawMessage = extractPayloadMessage(payload?.message);
  const preserveBackendMessage =
    kind === 'validation' ||
    kind === 'forbidden' ||
    (kind === 'unauthorized' && rawMessage !== undefined && rawMessage !== 'Unauthorized');

  return createAppError({
    kind,
    userMessage: preserveBackendMessage && rawMessage ? rawMessage : USER_MESSAGES[kind],
    // `response.message` incluye detalles de transporte; sólo va al log.
    technicalMessage: rawMessage ?? response.message ?? `HTTP ${response.status}`,
    status: response.status,
    code: payload?.code,
    fieldErrors: payload?.fieldErrors,
    cause: response,
  });
}

function extractPayloadMessage(message: string | readonly string[] | undefined): string | undefined {
  if (typeof message === 'string') {
    const trimmed = message.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  if (Array.isArray(message) && message.length > 0) {
    const joined = message.filter((item): item is string => typeof item === 'string').join(' · ').trim();
    return joined.length > 0 ? joined : undefined;
  }
  return undefined;
}

/** Mensaje de usuario asociado a una categoría de error. */
export function userMessageFor(kind: AppErrorKind): string {
  return USER_MESSAGES[kind];
}

function resolveKind(status: number): AppErrorKind {
  switch (status) {
    case 0:
    // El service worker responde 504 cuando no hay red.
    case HttpStatusCode.GatewayTimeout:
      return 'network';
    case HttpStatusCode.Unauthorized:
      return 'unauthorized';
    case HttpStatusCode.Forbidden:
      return 'forbidden';
    case HttpStatusCode.NotFound:
      return 'not-found';
    case HttpStatusCode.Conflict:
      return 'conflict';
    case HttpStatusCode.UnprocessableEntity:
    case HttpStatusCode.BadRequest:
      return 'validation';
    default:
      return status >= HttpStatusCode.InternalServerError ? 'server' : 'client';
  }
}
