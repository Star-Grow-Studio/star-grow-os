import { Injectable, computed, inject, signal } from '@angular/core';

import type {
  NotificationFeedCounter,
  NotificationFeedItem,
} from '@core/notifications/models/notification-feed.model';
import { NotificationFeedApi } from '@core/notifications/services/notification-feed-api';

/** Estado de carga del feed. */
export type NotificationFeedStatus = 'idle' | 'loading' | 'loaded' | 'error';

/**
 * Feed de notificaciones del usuario activo.
 *
 * Mantiene los hechos ya ocurridos, su estado de lectura y los totales de la
 * bandeja (`GET /notifications/counter`), que cubren toda la bandeja aunque el
 * listado llegue truncado. Mientras el contador no llega, los totales se
 * derivan del listado cargado. La marca de lectura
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
  private readonly serverCounter = signal<NotificationFeedCounter | null>(null);
  private inFlight = false;

  readonly notifications = this.items.asReadonly();
  readonly loading = computed(() => this.status() === 'loading');
  /** Totales de la bandeja: los de la API o, sin ellos, los del listado. */
  readonly counter = computed<NotificationFeedCounter>(
    () => this.serverCounter() ?? countLocally(this.items()),
  );
  readonly unreadCount = computed(() => this.counter().unread);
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
    this.refreshCounter();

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

  /** Vuelve a pedir los totales; si fallan se conservan los anteriores. */
  refreshCounter(): void {
    this.api.counter().subscribe({
      next: (counter) => this.serverCounter.set(counter),
      error: () => undefined,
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

    // El contador puede ver no leídas fuera del listado truncado.
    if (unread.length === 0 && this.unreadCount() === 0) {
      return;
    }

    const previous = this.serverCounter();
    this.applyRead(unread);
    this.serverCounter.update((counter) => counter && { ...counter, unread: 0, read: counter.total });
    this.api.markAllAsRead().subscribe({
      error: () => {
        this.items.update((items) => setRead(items, unread, false));
        this.serverCounter.set(previous);
      },
    });
  }

  private applyRead(ids: readonly string[]): void {
    this.items.update((items) => setRead(items, ids, true));
    this.shiftUnread(-ids.length);
  }

  private applyUnread(ids: readonly string[]): void {
    this.items.update((items) => setRead(items, ids, false));
    this.shiftUnread(ids.length);
  }

  /** Ajuste optimista del contador de la API al cambiar lecturas localmente. */
  private shiftUnread(delta: number): void {
    this.serverCounter.update((counter) => {
      if (!counter) return counter;
      const unread = Math.min(counter.total, Math.max(0, counter.unread + delta));
      return { ...counter, unread, read: counter.total - unread };
    });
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

/** Totales derivados del listado cargado, mientras no hay contador de la API. */
function countLocally(items: readonly NotificationFeedItem[]): NotificationFeedCounter {
  const byTone = { info: 0, success: 0, warning: 0, danger: 0 };
  let unread = 0;
  for (const item of items) {
    byTone[item.tone] += 1;
    if (!item.read) unread += 1;
  }
  return { total: items.length, unread, read: items.length - unread, byTone };
}
