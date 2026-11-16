import '@angular/compiler';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { Router } from '@angular/router';
import { EvidenceListPage } from './evidence-list.page';
import { EvidenceService } from '../../services/evidence.service';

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

describe('EvidenceListPage', () => {
  let page: EvidenceListPage;
  let service: EvidenceService;
  let mockRouter: Router;

  beforeEach(() => {
    service = new EvidenceService(new MockStorageService() as any, new MockNotificationService() as any);
    mockRouter = {
      navigate: vi.fn(),
    } as unknown as Router;
    page = new EvidenceListPage(service, mockRouter);
  });

  it('debe inicializarse con datos y opciones de filtro calculadas', () => {
    expect(page.totalItems()).toBeGreaterThan(0);
    expect(page.projectOptions.length).toBeGreaterThan(1);
    expect(page.assignmentOptions.length).toBeGreaterThan(1);
    expect(page.collaboratorOptions.length).toBeGreaterThan(1);
  });

  it('debe cambiar de vista entre "grid" y "list"', () => {
    expect(page.viewMode).toBe('grid');
    page.setViewMode('list');
    expect(page.viewMode).toBe('list');
  });

  it('debe navegar a la pantalla completa de detalle al seleccionar una evidencia', () => {
    const item = service.evidences()[0];
    page.openPreview(item);
    expect(service.selectedEvidenceId()).toBe(item.id);
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/app/evidence', item.id]);
  });

  it('debe abrir y cerrar el modal para tomar nueva fotografía', () => {
    expect(page.isTakeModalOpen()).toBe(false);
    page.openTakeModal();
    expect(page.isTakeModalOpen()).toBe(true);
    page.closeTakeModal();
    expect(page.isTakeModalOpen()).toBe(false);
  });

  it('debe paginar los resultados correctamente', () => {
    expect(page.currentPage()).toBe(1);
    if (page.totalPages() > 1) {
      page.nextPage();
      expect(page.currentPage()).toBe(2);
      page.prevPage();
      expect(page.currentPage()).toBe(1);
    }
  });

  it('debe filtrar elementos cuando cambia un filtro', () => {
    page.onFilterChange('projectId', 'p-1');
    expect(page.filteredEvidences().every((e) => e.projectId === 'p-1')).toBe(true);
  });

  it('debe ocultar filtro de colaborador para rol EMPLOYEE y permitirlo para otros roles', () => {
    expect(page.canFilterByCollaborator()).toBe(true);

    const mockEmployeePermission = {
      primaryRole: () => 'EMPLOYEE',
    };
    const employeePage = new EvidenceListPage(service, mockRouter, mockEmployeePermission as any);
    expect(employeePage.isEmployee()).toBe(true);
    expect(employeePage.canFilterByCollaborator()).toBe(false);
  });

  it('debe devolver fotos de la asignación para el mosaico de cards', () => {
    const itemWithPhotos = {
      ...service.evidences()[0],
      photos: ['url1.jpg', 'url2.jpg', 'url3.jpg', 'url4.jpg'],
    };
    expect(page.getItemPhotos(itemWithPhotos)).toEqual(['url1.jpg', 'url2.jpg', 'url3.jpg', 'url4.jpg']);

    const itemWithoutPhotos = {
      ...service.evidences()[0],
      photos: undefined,
      thumbnailUrl: 'thumb.jpg',
    };
    expect(page.getItemPhotos(itemWithoutPhotos)).toEqual(['thumb.jpg']);
  });
});
