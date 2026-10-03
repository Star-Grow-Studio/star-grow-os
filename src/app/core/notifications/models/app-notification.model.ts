/** Severidad de una notificación de interfaz. */
export type NotificationSeverity = 'success' | 'error' | 'warning' | 'info';

/** Notificación ya materializada en el estado global. */
export interface AppNotification {
  readonly id: string;
  readonly severity: NotificationSeverity;
  readonly message: string;
  /** Título opcional (en notificaciones de error suele omitirse). */
  readonly title?: string;
  /** Milisegundos antes de autodescartarse. `0` = permanece hasta descartarla. */
  readonly durationMs: number;
  readonly dismissible: boolean;
}

/** Datos mínimos para publicar una notificación. */
export interface NotificationInput {
  readonly severity: NotificationSeverity;
  readonly message: string;
  readonly title?: string;
  readonly durationMs?: number;
  readonly dismissible?: boolean;
}

/** Duración por defecto de una notificación informativa. */
export const NOTIFICATION_DEFAULT_DURATION_MS = 5000;

/** Duración por defecto de una notificación de error (requiere más lectura). */
export const NOTIFICATION_ERROR_DURATION_MS = 8000;
