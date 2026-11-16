import '@angular/compiler';
import { describe, it, expect, beforeEach } from 'vitest';
import { RequestsListPage } from './requests-list.page';
import { RequestsService } from '../../services/requests.service';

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

describe('RequestsListPage', () => {
  let page: RequestsListPage;
  let requestsService: RequestsService;

  beforeEach(() => {
    requestsService = new RequestsService(new MockStorageService() as any, new MockNotificationService() as any, null, null);
    page = new RequestsListPage(requestsService, new MockRouter() as any);
  });

  it('debe inicializar con la lista completa de solicitudes y KPIs', () => {
    expect(page.allRequests().length).toBeGreaterThan(0);
    expect(page.kpis().total).toBe(page.allRequests().length);
    expect(page.filteredRequests().length).toBe(page.allRequests().length);
  });

  it('debe actualizar el filtro de búsqueda y filtrar la lista', () => {
    page.searchTerm.set('Mariana');
    const filtered = page.filteredRequests();
    expect(filtered.length).toBe(1);
    expect(filtered[0].requesterName).toBe('Mariana Duarte');
  });

  it('debe resetear los filtros al estado inicial', () => {
    page.searchTerm.set('Mariana');
    page.statusFilter.set('RESOLVED');
    expect(page.hasActiveFilters()).toBe(true);

    page.resetFilters();
    expect(page.searchTerm()).toBe('');
    expect(page.statusFilter()).toBe('all');
    expect(page.hasActiveFilters()).toBe(false);
  });

  it('debe abrir y cerrar el drawer de configuración de portal', () => {
    expect(page.isPortalDrawerOpen()).toBe(false);

    page.openPortalDrawer('p-1');
    expect(page.isPortalDrawerOpen()).toBe(true);
    expect(page.selectedConfigProject()).toBe('p-1');

    page.closePortalDrawer();
    expect(page.isPortalDrawerOpen()).toBe(false);
  });

  it('debe generar correctamente las iniciales del nombre', () => {
    expect(page.getInitials('Laura Gómez')).toBe('LG');
    expect(page.getInitials('Carlos')).toBe('CA');
    expect(page.getInitials('')).toBe('IN');
  });
});
