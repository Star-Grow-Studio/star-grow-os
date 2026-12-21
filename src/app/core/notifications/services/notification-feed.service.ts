import { Injectable, computed, inject, signal } from '@angular/core';

import type { NotificationFeedItem } from '@core/notifications/models/notification-feed.model';
import { NotificationFeedApi } from '@core/notifications/services/notification-feed-api';

/** Estado de carga del feed. */
export type NotificationFeedStatus = 'idle' | 'loading' | 'loaded' | 'error';

/**
 * Feed de notificaciones del usuario activo.
 *
 * Mantiene los hechos ya ocurridos y su estado de lectura. La marca de lectura
 * se aplica de forma local y optimista y la implementación HTTP del puerto la
 * persiste en la API; si la llamada falla, se revierte y queda el estado
 * anterior.
 *
 * Los errores de red los informa el interceptor global: aquí sólo se refleja el
 * estado para que la interfaz no quede bloqueada.
 */
@Injectable({ providedIn: 'root' })
export class NotificationFeedService {
  private readonly api = inject(NotificationFeedApi);
  private readonly items = signal<readonly NotificationFeedItem[]>([]);
  private readonly status = signal<NotificationFeedStatus>('idle');
  private inFlight = false;

  readonly notifications = this.items.asReadonly();
  readonly loading = computed(() => this.status() === 'loading');
  readonly unreadCount = computed(() => this.items().filter((item) => !item.read).length);
  readonly hasUnread = computed(() => this.unreadCount() > 0);
  readonly isEmpty = computed(() => this.status() === 'loaded' && this.items().length === 0);

  /**
   * Carga el feed. Las llamadas repetidas se ignoran salvo que se fuerce, de
   * modo que abrir la campana varias veces no genera tráfico innecesario.
   */
  load(options: { force?: boolean } = {}): void {
    const force = options.force ?? false;

    if (this.inFlight || (!force && this.status() === 'loaded')) {
      return;
    }

    this.inFlight = true;
    this.status.set('loading');

    this.api.list().subscribe({
      next: (items) => {
        this.items.set(items);
        this.status.set('loaded');
        this.inFlight = false;
      },
      error: () => {
        this.status.set('error');
        this.inFlight = false;
      },
    });
  }

  /** Marca una notificación como leída. */
  markAsRead(id: string): void {
    const target = this.items().find((item) => item.id === id);

    if (!target || target.read) {
      return;
    }

    this.applyRead([id]);
    this.api.markAsRead(id).subscribe({ error: () => this.applyUnread([id]) });
  }

  /** Marca todo el feed como leído. */
  markAllAsRead(): void {
    const unread = this.items()
      .filter((item) => !item.read)
      .map((item) => item.id);

    if (unread.length === 0) {
      return;
    }

    this.applyRead(unread);
    this.api.markAllAsRead().subscribe({ error: () => this.applyUnread(unread) });
  }

  private applyRead(ids: readonly string[]): void {
    this.items.update((items) => setRead(items, ids, true));
  }

  private applyUnread(ids: readonly string[]): void {
    this.items.update((items) => setRead(items, ids, false));
  }
}

/** Copia el feed cambiando el estado de lectura de los identificadores dados. */
function setRead(
  items: readonly NotificationFeedItem[],
  ids: readonly string[],
  read: boolean,
): readonly NotificationFeedItem[] {
  return items.map((item) => (ids.includes(item.id) ? { ...item, read } : item));
}
