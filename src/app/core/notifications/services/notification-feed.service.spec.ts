import { TestBed } from '@angular/core/testing';
import { of, throwError, type Observable } from 'rxjs';

import type {
  NotificationFeedCounter,
  NotificationFeedItem,
} from '@core/notifications/models/notification-feed.model';
import { NotificationFeedApi } from '@core/notifications/services/notification-feed-api';
import { NotificationFeedService } from '@core/notifications/services/notification-feed.service';

/** Puerto simulado que registra las llamadas recibidas. */
class FakeNotificationFeedApi extends NotificationFeedApi {
  listCalls = 0;
  readonly readCalls: string[] = [];
  allReadCalls = 0;

  constructor(
    private readonly items: readonly NotificationFeedItem[],
    private readonly failure: Error | null = null,
    /** Totales de la API; `null` simula que el contador falla. */
    private readonly totals: NotificationFeedCounter | null = null,
  ) {
    super();
  }

  override counter(): Observable<NotificationFeedCounter> {
    return this.totals ? of(this.totals) : throwError(() => new Error('sin contador'));
  }

  override list(): Observable<readonly NotificationFeedItem[]> {
    this.listCalls += 1;

    return this.failure ? throwError(() => this.failure) : of(this.items);
  }

  override markAsRead(id: string): Observable<void> {
    this.readCalls.push(id);

    return of(undefined);
  }

  override markAllAsRead(): Observable<void> {
    this.allReadCalls += 1;

    return of(undefined);
  }
}

function feedItem(id: string, read: boolean): NotificationFeedItem {
  return {
    id,
    title: `Aviso ${id}`,
    occurredAt: '2026-09-26T10:00:00.000Z',
    tone: 'info',
    read,
  };
}

function setup(api: FakeNotificationFeedApi): NotificationFeedService {
  TestBed.configureTestingModule({
    providers: [NotificationFeedService, { provide: NotificationFeedApi, useValue: api }],
  });

  return TestBed.inject(NotificationFeedService);
}

describe('NotificationFeedService', () => {
  it('expone el feed y cuenta las no leídas', () => {
    const api = new FakeNotificationFeedApi([
      feedItem('n-1', false),
      feedItem('n-2', true),
      feedItem('n-3', false),
    ]);
    const service = setup(api);

    service.load();

    expect(service.notifications()).toHaveLength(3);
    expect(service.unreadCount()).toBe(2);
    expect(service.hasUnread()).toBe(true);
    expect(service.loading()).toBe(false);
  });

  it('no repite la carga si el feed ya está cargado', () => {
    const api = new FakeNotificationFeedApi([feedItem('n-1', false)]);
    const service = setup(api);

    service.load();
    service.load();

    expect(api.listCalls).toBe(1);

    service.load({ force: true });

    expect(api.listCalls).toBe(2);
  });

  it('marca una notificación como leída de forma optimista', () => {
    const api = new FakeNotificationFeedApi([feedItem('n-1', false), feedItem('n-2', false)]);
    const service = setup(api);

    service.load();
    service.markAsRead('n-1');

    expect(api.readCalls).toEqual(['n-1']);
    expect(service.unreadCount()).toBe(1);
  });

  it('marca todo el feed como leído', () => {
    const api = new FakeNotificationFeedApi([feedItem('n-1', false), feedItem('n-2', false)]);
    const service = setup(api);

    service.load();
    service.markAllAsRead();

    expect(api.allReadCalls).toBe(1);
    expect(service.unreadCount()).toBe(0);
    expect(service.hasUnread()).toBe(false);
  });

  it('toma los totales del contador de la API aunque el listado venga truncado', () => {
    const api = new FakeNotificationFeedApi([feedItem('n-1', false)], null, {
      total: 140,
      unread: 12,
      read: 128,
      byTone: { info: 100, success: 20, warning: 20, danger: 0 },
    });
    const service = setup(api);

    service.load();

    expect(service.notifications()).toHaveLength(1);
    expect(service.unreadCount()).toBe(12);
    expect(service.counter().byTone.warning).toBe(20);

    service.markAsRead('n-1');

    expect(service.counter()).toMatchObject({ total: 140, unread: 11, read: 129 });

    service.markAllAsRead();

    expect(service.counter()).toMatchObject({ unread: 0, read: 140 });
  });

  it('deja el estado en error si la carga falla', () => {
    const api = new FakeNotificationFeedApi([], new Error('sin conexión'));
    const service = setup(api);

    service.load();

    expect(service.loading()).toBe(false);
    expect(service.notifications()).toEqual([]);
    expect(service.isEmpty()).toBe(false);
  });
});
