/**
 * Forma del cuerpo de error que devuelve la API NestJS.
 * Se define de forma opcional/tolerante: el frontend nunca confía en que
 * exista ni en su contenido.
 */
export interface ApiErrorResponse {
  /** Código funcional estable (por ejemplo `PASSWORD_CHANGE_REQUIRED`). */
  readonly code?: string;
  /** Mensaje devuelto por NestJS (cadena o lista de validaciones). */
  readonly message?: string | readonly string[];
  /** Código de estado HTTP incluido por NestJS. */
  readonly statusCode?: number;
  /** Errores por campo para formularios. */
  readonly fieldErrors?: Readonly<Record<string, readonly string[]>>;
}

/** Type guard de `ApiErrorResponse`. */
export function isApiErrorResponse(value: unknown): value is ApiErrorResponse {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const candidate = value as ApiErrorResponse;

  return (
    typeof candidate.code === 'string' ||
    typeof candidate.message === 'string' ||
    Array.isArray(candidate.message)
  );
}
