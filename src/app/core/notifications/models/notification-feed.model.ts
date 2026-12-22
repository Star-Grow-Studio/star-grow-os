/**
 * Severidad de una notificación del feed.
 *
 * Es un tono semántico de presentación (color + icono), no un estado de
 * negocio: la traducción a la interfaz la hace el componente que la muestra.
 */
export type NotificationFeedTone = 'info' | 'success' | 'warning' | 'danger';

/** Notificación del feed del usuario (campana del navbar). */
export interface NotificationFeedItem {
  readonly id: string;
  readonly title: string;
  /** Detalle corto: contexto de la notificación. */
  readonly description?: string;
  /** Momento en que ocurrió, en ISO 8601. */
  readonly occurredAt: string;
  readonly tone: NotificationFeedTone;
  readonly read: boolean;
  /** Ruta interna a la que lleva la notificación, si aplica. */
  readonly route?: string;
}

/**
 * Totales de la bandeja del usuario (`GET /notifications/counter`).
 *
 * Se calculan en la API sobre toda la bandeja, no solo sobre las filas que
 * devuelve el listado, que llega truncado a las más recientes.
 */
export interface NotificationFeedCounter {
  readonly total: number;
  readonly unread: number;
  readonly read: number;
  readonly byTone: Readonly<Record<NotificationFeedTone, number>>;
}
