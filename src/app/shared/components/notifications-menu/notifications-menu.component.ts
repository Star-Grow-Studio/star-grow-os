import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { BadgeVariant } from '@shared/components/badge/badge.component';
import {
  DropdownComponent,
  DropdownTriggerDirective,
} from '@shared/components/dropdown/dropdown.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import type { IconName } from '@shared/components/icon/icon-registry';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';

/**
 * Notificación ya preparada para mostrarse.
 *
 * Las fechas llegan formateadas porque el idioma y la zona horaria son
 * contexto (tenant/usuario) y no responsabilidad de un componente de
 * presentación.
 */
export interface NotificationMenuEntry {
  readonly id: string;
  readonly title: string;
  readonly description?: string;
  /** Tiempo relativo ya traducido («hace 5 min»). */
  readonly relativeTime: string;
  readonly tone: BadgeVariant;
  readonly read: boolean;
}

/** Contadores por encima de este valor se resumen como `9+`. */
const COUNTER_LIMIT = 9;

/** Filas de esqueleto mientras se carga el feed. */
const SKELETON_ROWS = [0, 1, 2];

const TONE_ICONS: Readonly<Record<string, IconName>> = {
  success: 'check-circle',
  warning: 'alert',
  danger: 'alert',
  info: 'bell',
};

/**
 * Campana de notificaciones del navbar.
 *
 * Es presentacional: recibe las notificaciones ya resueltas por el layout y
 * comunica las intenciones del usuario. Cubre los tres estados del panel
 * (cargando, vacío, con datos) y el contador de no leídas.
 */
@Component({
  selector: 'sg-notifications-menu',
  imports: [
    DropdownComponent,
    DropdownTriggerDirective,
    IconComponent,
    RouterLink,
    SkeletonComponent,
  ],
  templateUrl: './notifications-menu.component.html',
  styleUrl: './notifications-menu.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificationsMenuComponent {
  readonly entries = input<readonly NotificationMenuEntry[]>([]);
  readonly loading = input(false);
  readonly panelTitle = input('Notificaciones');
  readonly emptyLabel = input('No tienes notificaciones por ahora.');
  /** Ruta del listado completo; si se omite no se muestra el pie. */
  readonly viewAllRoute = input<string | undefined>();

  /** Se emite al abrir o cerrar el panel (el layout carga el feed al abrir). */
  readonly opened = output<boolean>();
  readonly itemSelected = output<NotificationMenuEntry>();
  readonly markedAllRead = output<void>();

  protected readonly skeletonRows = SKELETON_ROWS;

  protected readonly rows = computed(() =>
    this.entries().map((entry) => ({
      entry,
      icon: TONE_ICONS[entry.tone] ?? 'bell',
    })),
  );

  protected readonly unreadCount = computed(
    () => this.entries().filter((entry) => !entry.read).length,
  );
  protected readonly hasUnread = computed(() => this.unreadCount() > 0);
  protected readonly counter = computed(() =>
    this.unreadCount() > COUNTER_LIMIT ? `${COUNTER_LIMIT}+` : String(this.unreadCount()),
  );
  protected readonly triggerLabel = computed(() =>
    this.hasUnread()
      ? `Notificaciones: ${this.unreadCount()} sin leer`
      : 'Notificaciones: sin novedades',
  );
}
