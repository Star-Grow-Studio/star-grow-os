import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { NotificationService } from '@core/notifications/services/notification.service';
import type { AppNotification } from '@core/notifications/models/app-notification.model';

/**
 * Contenedor de notificaciones de interfaz.
 *
 * Único punto de renderizado: los servicios publican en `NotificationService`
 * y este componente decide cómo se muestran (mobile first: abajo y a lo ancho).
 */
@Component({
  selector: 'sg-notification-host',
  templateUrl: './notification-host.component.html',
  styleUrl: './notification-host.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificationHostComponent {
  private readonly notificationService = inject(NotificationService);

  protected readonly notifications = this.notificationService.notifications;

  protected dismiss(notification: AppNotification): void {
    this.notificationService.dismiss(notification.id);
  }
}
