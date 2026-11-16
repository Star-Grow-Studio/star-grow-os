import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { NotificationService } from '@core/notifications/services/notification.service';
import type { AppNotification, NotificationSeverity } from '@core/notifications/models/app-notification.model';
import { IconComponent } from '@shared/components/icon/icon.component';
import type { IconName } from '@shared/components/icon/icon-registry';

/**
 * Contenedor de notificaciones de interfaz.
 *
 * Único punto de renderizado: los servicios publican en `NotificationService`
 * y este componente decide cómo se muestran (estilo toast moderno y flotante).
 */
@Component({
  selector: 'sg-notification-host',
  imports: [IconComponent],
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

  protected getSeverityIcon(severity: NotificationSeverity): IconName {
    switch (severity) {
      case 'success':
        return 'check-circle';
      case 'warning':
        return 'alert';
      case 'error':
        return 'alert-circle';
      case 'info':
      default:
        return 'info-circle';
    }
  }
}
