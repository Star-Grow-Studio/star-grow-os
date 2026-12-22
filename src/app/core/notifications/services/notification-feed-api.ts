import type { Observable } from 'rxjs';

import type {
  NotificationFeedCounter,
  NotificationFeedItem,
} from '@core/notifications/models/notification-feed.model';

/**
 * Puerto del feed de notificaciones del usuario.
 *
 * Es un puerto distinto del de notificaciones de interfaz (`NotificationService`,
 * que son avisos efímeros tipo toast): aquí se leen hechos ya ocurridos en la
 * plataforma y se marcan como leídos.
 *
 * Contrato de la API NestJS (módulo `notifications`):
 * - `GET  /notifications`
 * - `GET  /notifications/counter`
 * - `POST /notifications/:id/read`
 * - `POST /notifications/read-all`
 */
export abstract class NotificationFeedApi {
  abstract list(): Observable<readonly NotificationFeedItem[]>;
  abstract counter(): Observable<NotificationFeedCounter>;
  abstract markAsRead(id: string): Observable<void>;
  abstract markAllAsRead(): Observable<void>;
}
