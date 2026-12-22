import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { AppConfigService } from '@core/config/services/app-config.service';
import { API_ROUTES } from '@core/http/api-routes';
import type {
  NotificationFeedCounter,
  NotificationFeedItem,
} from '@core/notifications/models/notification-feed.model';
import { NotificationFeedApi } from '@core/notifications/services/notification-feed-api';

/**
 * Implementación HTTP del feed de notificaciones (API NestJS).
 *
 * Los endpoints se declaran en `API_ROUTES`; aquí no se escribe ninguna URL.
 */
@Injectable()
export class HttpNotificationFeedApi extends NotificationFeedApi {
  private readonly http = inject(HttpClient);
  private readonly config = inject(AppConfigService);

  override list(): Observable<readonly NotificationFeedItem[]> {
    return this.http.get<readonly NotificationFeedItem[]>(
      this.config.apiUrlFor(API_ROUTES.notifications.list),
    );
  }

  override counter(): Observable<NotificationFeedCounter> {
    return this.http.get<NotificationFeedCounter>(
      this.config.apiUrlFor(API_ROUTES.notifications.counter),
    );
  }

  override markAsRead(id: string): Observable<void> {
    return this.http.post<void>(this.config.apiUrlFor(API_ROUTES.notifications.read(id)), {});
  }

  override markAllAsRead(): Observable<void> {
    return this.http.post<void>(this.config.apiUrlFor(API_ROUTES.notifications.readAll), {});
  }
}
