// =============================================================================
// Star Grow OS · Modelos compartidos y agnósticos del negocio
// =============================================================================

/**
 * Categoría de un error de aplicación. Se usa para decidir el mensaje mostrado
 * al usuario y la estrategia de recuperación, nunca para lógica de negocio.
 */
export type AppErrorKind =
  | 'network'
  | 'unauthorized'
  | 'forbidden'
  | 'not-found'
  | 'conflict'
  | 'validation'
  | 'server'
  | 'client'
  | 'tenant-unavailable'
  | 'unknown';

/**
 * Error normalizado de la aplicación.
 *
 * Separa siempre el mensaje técnico (para logging) del mensaje de usuario
 * (seguro para mostrar en la interfaz).
 */
export interface AppError {
  readonly kind: AppErrorKind;
  /** Mensaje apto para el usuario final (nunca contiene detalles técnicos). */
  readonly userMessage: string;
  /** Detalle técnico para logging/diagnóstico. */
  readonly technicalMessage: string;
  /** Código HTTP cuando el origen es una respuesta del backend. */
  readonly status?: number;
  /** Código funcional devuelto por la API (`error.code`). */
  readonly code?: string;
  /** Errores de validación por campo, si aplica. */
  readonly fieldErrors?: Readonly<Record<string, readonly string[]>>;
  /** Momento en que se produjo (ISO 8601). */
  readonly timestamp: string;
  /** Error original, sólo para logging. */
  readonly cause?: unknown;
}

/** Datos de entrada para construir un `AppError`. */
export interface AppErrorInput {
  readonly kind: AppErrorKind;
  readonly userMessage: string;
  readonly technicalMessage?: string;
  readonly status?: number;
  readonly code?: string;
  readonly fieldErrors?: Readonly<Record<string, readonly string[]>>;
  readonly cause?: unknown;
}

/** Construye un `AppError` normalizado. */
export function createAppError(input: AppErrorInput): AppError {
  return {
    kind: input.kind,
    userMessage: input.userMessage,
    technicalMessage: input.technicalMessage ?? input.userMessage,
    status: input.status,
    code: input.code,
    fieldErrors: input.fieldErrors,
    timestamp: new Date().toISOString(),
    cause: input.cause,
  };
}

/** Type guard de `AppError`. */
export function isAppError(value: unknown): value is AppError {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const candidate = value as Partial<AppError>;

  return typeof candidate.kind === 'string' && typeof candidate.userMessage === 'string';
}
