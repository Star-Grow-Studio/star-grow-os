import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CardComponent } from '@shared/components/card/card.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import { RevealDirective } from '@shared/directives/reveal.directive';
import { formatTime } from '@shared/utils/date.util';

import type { DashboardNotification } from '../../models/dashboard.model';

/**
 * Avisos recientes del tenant.
 *
 * Cada aviso se lee en dos líneas: qué ha pasado y quién/dónde/cuándo. Los que
 * aún no se han leído —los más recientes— llevan más peso tipográfico, de modo
 * que la jerarquía de la lista es también la jerarquía de la información.
 */
@Component({
  selector: 'sg-recent-notifications',
  imports: [CardComponent, IconComponent, RouterLink],
  templateUrl: './recent-notifications.component.html',
  styleUrl: './recent-notifications.component.scss',
  hostDirectives: [RevealDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecentNotificationsComponent {
  readonly notifications = input.required<readonly DashboardNotification[]>();
  readonly viewAllRoute = input<string | undefined>();
  /** Idioma del tenant: define el formato de las horas. */
  readonly locale = input('es');
  readonly timezone = input<string | undefined>();

  protected readonly rows = computed(() => {
    const context = { locale: this.locale(), timezone: this.timezone() };

    return this.notifications().map((notification) => ({
      notification,
      // El momento acompaña al detalle: quién, dónde y cuándo en una lectura.
      detail: `${notification.detail} · ${formatTime(notification.occurredAt, context)}`,
    }));
  });
}
