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
