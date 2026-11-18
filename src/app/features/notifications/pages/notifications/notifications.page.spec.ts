import '@angular/compiler';
import { signal } from '@angular/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { NotificationFeedItem } from '@core/notifications/models/notification-feed.model';
import type { NotificationFeedService } from '@core/notifications/services/notification-feed.service';
import type { NotificationService } from '@core/notifications/services/notification.service';
import { NotificationsPage } from './notifications.page';

class MockNotificationFeedService {
  private readonly items = signal<NotificationFeedItem[]>([
    {
      id: 'n-1',
      title: 'Asignación completada',
      description: 'Mantenimiento preventivo',
      tone: 'success',
      read: false,
      occurredAt: new Date().toISOString(),
    },
    {
      id: 'n-2',
      title: 'Alerta crítica de seguridad',
      description: 'Sensor fuera de rango',
      tone: 'danger',
      read: true,
      occurredAt: new Date(Date.now() - 3600000).toISOString(),
    },
  ]);

  readonly notifications = this.items.asReadonly();
  readonly loading = signal(false);

  load = vi.fn();
  markAsRead = vi.fn((id: string) => {
    this.items.update((list) =>
      list.map((item) => (item.id === id ? { ...item, read: true } : item)),
    );
  });
  markAllAsRead = vi.fn(() => {
    this.items.update((list) => list.map((item) => ({ ...item, read: true })));
  });
}

class MockNotificationService {
  readonly pushes: unknown[] = [];
  push(input: unknown): string {
    this.pushes.push(input);
    return 'notif-id';
  }
}

describe('NotificationsPage', () => {
  let feedService: MockNotificationFeedService;
  let notificationService: MockNotificationService;
  let page: NotificationsPage;

  beforeEach(() => {
    feedService = new MockNotificationFeedService();
    notificationService = new MockNotificationService();
    page = new NotificationsPage(
      feedService as unknown as NotificationFeedService,
      notificationService as unknown as NotificationService,
    );
    page.ngOnInit();
  });

  it('debe crearse correctamente y llamar a feed.load', () => {
    expect(page).toBeTruthy();
    expect(feedService.load).toHaveBeenCalled();
  });

  it('debe calcular métricas correctamente', () => {
    expect(page.totalCount()).toBe(2);
    expect(page.unreadCount()).toBe(1);
    expect(page.readCount()).toBe(1);
    expect(page.actionableCount()).toBe(1);
  });

  it('debe filtrar notificaciones sin leer al activar la pestaña unread', () => {
    page.onTabChange('unread');
    expect(page.displayedItems().length).toBe(1);
    expect(page.displayedItems()[0].id).toBe('n-1');
  });

  it('debe filtrar por texto de búsqueda', () => {
    page.searchQuery.set('crítica');
    expect(page.displayedItems().length).toBe(1);
    expect(page.displayedItems()[0].id).toBe('n-2');
  });

  it('debe descartar un elemento de la vista', () => {
    const item = page.displayedItems()[0];
    page.dismiss(item);
    expect(page.totalCount()).toBe(1);
  });

  it('debe llamar a markAllAsRead en el feed', () => {
    page.markAllAsRead();
    expect(feedService.markAllAsRead).toHaveBeenCalled();
    expect(page.unreadCount()).toBe(0);
  });

  it('debe marcar una notificación como leída con toggleRead', () => {
    const item = page.displayedItems()[0];
    page.toggleRead(item);
    expect(feedService.markAsRead).toHaveBeenCalledWith('n-1');
  });
});
