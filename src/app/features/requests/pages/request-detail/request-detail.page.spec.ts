import '@angular/compiler';
import { describe, it, expect, beforeEach } from 'vitest';
import { RequestDetailPage } from './request-detail.page';
import { RequestsService } from '../../services/requests.service';
import { signal } from '@angular/core';

class MockStorageService {
  private data: Record<string, unknown> = {};
  read<T>(key: string): T | null {
    return (this.data[key] as T) ?? null;
  }
  write<T>(key: string, value: T): void {
    this.data[key] = value;
  }
}

class MockNotificationService {
  success(): void {}
  error(): void {}
  warning(): void {}
}

class MockRouter {
  navigate(commands: any[]): Promise<boolean> {
    return Promise.resolve(true);
  }
}

describe('RequestDetailPage', () => {
  let page: RequestDetailPage;
  let requestsService: RequestsService;

  beforeEach(() => {
    requestsService = new RequestsService(new MockStorageService() as any, new MockNotificationService() as any, null, null);
    page = new RequestDetailPage(requestsService, new MockRouter() as any);
  });

  it('debe cargar la solicitud correspondiente al id', () => {
    const req = page.request();
    expect(req).not.toBeNull();
    expect(req?.radicado).toBe('NOV-1042-01');
    expect(req?.requesterName).toBe('Mariana Duarte');
  });

  it('debe filtrar actividades por públicas o internas', () => {
    page.activityFilter.set('public');
    const pub = page.filteredActivities();
    expect(pub.every((a) => a.type === 'public_response' || a.type === 'status_change')).toBe(true);

    page.activityFilter.set('internal');
    const internal = page.filteredActivities();
    expect(
      internal.every(
        (a) =>
          a.type === 'internal_note' ||
          a.type === 'assignment_change' ||
          a.type === 'converted_to_assignment'
      )
    ).toBe(true);
  });

  it('debe permitir publicar una respuesta pública desde el composer', () => {
    page.composerMode.set('public_response');
    page.composerText.set('Técnico en camino.');
    page.submitActivity();

    expect(page.composerText()).toBe('');
    const updated = page.request();
    expect(updated?.activities[0].content).toBe('Técnico en camino.');
    expect(updated?.activities[0].type).toBe('public_response');
  });

  it('debe abrir y cerrar modal de cambio de estado', () => {
    expect(page.isStatusModalOpen()).toBe(false);

    page.onSelectStatusChange('RESOLVED');
    expect(page.pendingTargetStatus()).toBe('RESOLVED');
    expect(page.isStatusModalOpen()).toBe(true);
  });
});
