import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import type {
  NotificationFeedCounter,
  NotificationFeedItem,
  NotificationFeedTone,
} from '@core/notifications/models/notification-feed.model';
import { NotificationFeedService } from '@core/notifications/services/notification-feed.service';
import { NotificationService } from '@core/notifications/services/notification.service';
import {
  BadgeComponent,
  type BadgeVariant,
  ButtonComponent,
  CardComponent,
  EmptyStateComponent,
  IconComponent,
  type IconName,
  OperaMetricCardComponent,
  SegmentedComponent,
  type SegmentedOption,
  SkeletonComponent,
} from '@shared/components';

export type NotificationFilterTab = 'all' | 'unread' | 'actionable' | 'success' | 'info';

export interface NotificationDisplayItem {
  readonly raw: NotificationFeedItem;
  readonly id: string;
  readonly title: string;
  readonly description?: string;
  readonly occurredAt: string;
  readonly formattedTime: string;
  readonly groupKey: 'today' | 'week' | 'earlier';
  readonly groupLabel: string;
  readonly tone: NotificationFeedTone;
  readonly badgeVariant: BadgeVariant;
  readonly toneLabel: string;
  readonly iconName: IconName;
  readonly read: boolean;
  readonly route?: string;
}

const TONE_CONFIG: Record<
  NotificationFeedTone,
  { readonly icon: IconName; readonly badge: BadgeVariant; readonly label: string }
> = {
  success: { icon: 'check-circle', badge: 'success', label: 'Completado' },
  warning: { icon: 'alert', badge: 'warning', label: 'Atención' },
  danger: { icon: 'alert', badge: 'danger', label: 'Crítico' },
  info: { icon: 'bell', badge: 'info', label: 'Informativo' },
};

@Component({
  selector: 'sg-notifications-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    IconComponent,
    BadgeComponent,
    ButtonComponent,
    CardComponent,
    EmptyStateComponent,
    OperaMetricCardComponent,
    SegmentedComponent,
    SkeletonComponent,
  ],
  templateUrl: './notifications.page.html',
  styleUrl: './notifications.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificationsPage implements OnInit {
  readonly feed: NotificationFeedService;
  readonly notificationService: NotificationService;

  /** Filtro de pestaña activo. */
  readonly activeTab = signal<NotificationFilterTab>('all');

  /** Término de búsqueda en texto. */
  readonly searchQuery = signal('');

  /** Lista de notificaciones descartadas en la sesión. */
  readonly dismissedIds = signal<Set<string>>(new Set());

  /** Notificaciones no descartadas del feed. */
  readonly activeItems = computed(() => {
    const dismissed = this.dismissedIds();
    const list = this.feed.notifications ? this.feed.notifications() : [];
    return list.filter((item) => !dismissed.has(item.id));
  });

  /**
   * Totales de la bandeja: los de `GET /notifications/counter` (cubren toda la
   * bandeja, no solo las filas cargadas) menos lo descartado en la sesión.
   */
  private readonly totals = computed(() => {
    const list = this.feed.notifications ? this.feed.notifications() : [];
    const base = this.feed.counter ? this.feed.counter() : countItems(list);
    const dismissed = this.dismissedIds();
    const gone = countItems(list.filter((item) => dismissed.has(item.id)));
    const minus = (a: number, b: number) => Math.max(0, a - b);
    return {
      total: minus(base.total, gone.total),
      unread: minus(base.unread, gone.unread),
      read: minus(base.read, gone.read),
      info: minus(base.byTone.info, gone.byTone.info),
      success: minus(base.byTone.success, gone.byTone.success),
      actionable: minus(
        base.byTone.warning + base.byTone.danger,
        gone.byTone.warning + gone.byTone.danger,
      ),
    };
  });

  /** Métricas de resumen */
  readonly totalCount = computed(() => this.totals().total);
  readonly unreadCount = computed(() => this.totals().unread);
  readonly readCount = computed(() => this.totals().read);
  readonly actionableCount = computed(() => this.totals().actionable);

  /** Opciones de pestañas para sg-segmented */
  readonly tabOptions = computed<readonly SegmentedOption[]>(() => [
    {
      value: 'all',
      label: `Todas (${this.totalCount()})`,
      icon: 'bell',
    },
    {
      value: 'unread',
      label: `Sin leer (${this.unreadCount()})`,
      icon: 'sparkles',
    },
    {
      value: 'actionable',
      label: `Avisos y Alertas (${this.actionableCount()})`,
      icon: 'alert',
    },
    {
      value: 'success',
      label: `Éxitos (${this.totals().success})`,
      icon: 'check-circle',
    },
    {
      value: 'info',
      label: `Informativas (${this.totals().info})`,
      icon: 'info-circle',
    },
  ]);

  /** Notificaciones enriquecidas y filtradas */
  readonly displayedItems = computed<readonly NotificationDisplayItem[]>(() => {
    const items = this.activeItems();
    const tab = this.activeTab();
    const query = this.searchQuery().trim().toLowerCase();

    const filtered = items.filter((item) => {
      if (tab === 'unread' && item.read) return false;
      if (tab === 'actionable' && item.tone !== 'warning' && item.tone !== 'danger') return false;
      if (tab === 'success' && item.tone !== 'success') return false;
      if (tab === 'info' && item.tone !== 'info') return false;

      if (query.length > 0) {
        const matchesTitle = item.title.toLowerCase().includes(query);
        const matchesDesc = item.description?.toLowerCase().includes(query) ?? false;
        return matchesTitle || matchesDesc;
      }

      return true;
    });

    const now = new Date();

    return filtered.map((item) => {
      const date = new Date(item.occurredAt);
      const isToday = isSameDay(date, now);
      const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));

      let groupKey: 'today' | 'week' | 'earlier' = 'earlier';
      let groupLabel = 'Anteriores';

      if (isToday) {
        groupKey = 'today';
        groupLabel = 'Hoy';
      } else if (diffDays <= 7) {
        groupKey = 'week';
        groupLabel = 'Esta semana';
      }

      const toneCfg = TONE_CONFIG[item.tone] ?? TONE_CONFIG.info;

      return {
        raw: item,
        id: item.id,
        title: item.title,
        description: item.description,
        occurredAt: item.occurredAt,
        formattedTime: formatRelativeTime(date, now),
        groupKey,
        groupLabel,
        tone: item.tone,
        badgeVariant: toneCfg.badge,
        toneLabel: toneCfg.label,
        iconName: toneCfg.icon,
        read: item.read,
        route: item.route,
      };
    });
  });

  /** Grupos de notificaciones cronológicas */
  readonly groupedSections = computed(() => {
    const items = this.displayedItems();
    const groups: { key: string; label: string; items: NotificationDisplayItem[] }[] = [];

    const todayItems = items.filter((i) => i.groupKey === 'today');
    if (todayItems.length > 0) {
      groups.push({ key: 'today', label: 'Hoy', items: todayItems });
    }

    const weekItems = items.filter((i) => i.groupKey === 'week');
    if (weekItems.length > 0) {
      groups.push({ key: 'week', label: 'Esta semana', items: weekItems });
    }

    const earlierItems = items.filter((i) => i.groupKey === 'earlier');
    if (earlierItems.length > 0) {
      groups.push({ key: 'earlier', label: 'Anteriores', items: earlierItems });
    }

    return groups;
  });

  constructor(
    feed?: NotificationFeedService,
    notificationService?: NotificationService,
  ) {
    if (feed) {
      this.feed = feed;
    } else {
      try {
        this.feed = inject(NotificationFeedService);
      } catch {
        this.feed = {} as NotificationFeedService;
      }
    }

    if (notificationService) {
      this.notificationService = notificationService;
    } else {
      try {
        this.notificationService = inject(NotificationService);
      } catch {
        this.notificationService = { push: () => '' } as unknown as NotificationService;
      }
    }
  }

  ngOnInit(): void {
    if (this.feed?.load) {
      this.feed.load();
    }
  }

  onTabChange(tab: string): void {
    this.activeTab.set(tab as NotificationFilterTab);
  }

  markAllAsRead(): void {
    this.feed.markAllAsRead?.();
    this.notificationService.push({
      severity: 'success',
      title: 'Notificaciones actualizadas',
      message: 'Todas las notificaciones han sido marcadas como leídas.',
    });
  }

  toggleRead(item: NotificationDisplayItem, event?: Event): void {
    event?.stopPropagation();
    if (item.read) {
      this.notificationService.push({
        severity: 'info',
        title: 'Notificación',
        message: `«${item.title}» permanece registrada en tu historial.`,
      });
    } else {
      this.feed.markAsRead?.(item.id);
      this.notificationService.push({
        severity: 'success',
        title: 'Marcada como leída',
        message: `«${item.title}» ha sido marcada como leída.`,
      });
    }
  }

  dismiss(item: NotificationDisplayItem, event?: Event): void {
    event?.stopPropagation();
    this.dismissedIds.update((set) => {
      const next = new Set(set);
      next.add(item.id);
      return next;
    });
    this.notificationService.push({
      severity: 'info',
      title: 'Notificación descartada',
      message: `«${item.title}» fue retirada de la vista.`,
    });
  }

  refreshFeed(): void {
    this.feed.load?.({ force: true });
    this.notificationService.push({
      severity: 'info',
      title: 'Feed actualizado',
      message: 'Se sincronizaron las novedades más recientes.',
    });
  }

  clearFilters(): void {
    this.activeTab.set('all');
    this.searchQuery.set('');
  }
}

/** Totales de una lista de notificaciones, con la forma del contador de la API. */
function countItems(items: readonly NotificationFeedItem[]): NotificationFeedCounter {
  const byTone = { info: 0, success: 0, warning: 0, danger: 0 };
  let unread = 0;
  for (const item of items) {
    byTone[item.tone] += 1;
    if (!item.read) unread += 1;
  }
  return { total: items.length, unread, read: items.length - unread, byTone };
}

function isSameDay(d1: Date, d2: Date): boolean {
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  );
}

function formatRelativeTime(date: Date, now: Date): string {
  const diffMs = now.getTime() - date.getTime();
  const diffMinutes = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMinutes < 1) return 'Justo ahora';
  if (diffMinutes < 60) return `Hace ${diffMinutes} min`;
  if (diffHours < 24) return `Hace ${diffHours} ${diffHours === 1 ? 'hora' : 'horas'}`;
  if (diffDays === 1) return 'Ayer';
  if (diffDays < 7) return `Hace ${diffDays} días`;

  return date.toLocaleDateString('es-CO', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}
