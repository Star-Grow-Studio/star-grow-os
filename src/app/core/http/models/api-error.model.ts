/**
 * Forma del cuerpo de error que devolverá la API NestJS.
 * Se define de forma opcional/tolerante: el frontend nunca confía en que
 * exista ni en su contenido.
 */
export interface ApiErrorResponse {
  /** Código funcional estable (por ejemplo `TENANT_NOT_FOUND`). */
  readonly code?: string;
  /** Mensaje (puede ser técnico; se registra, no siempre se muestra). */
  readonly message?: string;
  /** Errores por campo para formularios. */
  readonly fieldErrors?: Readonly<Record<string, readonly string[]>>;
}

/** Type guard de `ApiErrorResponse`. */
export function isApiErrorResponse(value: unknown): value is ApiErrorResponse {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const candidate = value as ApiErrorResponse;

  return typeof candidate.code === 'string' || typeof candidate.message === 'string';
}
