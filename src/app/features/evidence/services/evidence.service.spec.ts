import { describe, it, expect, beforeEach } from 'vitest';
import { EvidenceService } from './evidence.service';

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

describe('EvidenceService', () => {
  let service: EvidenceService;
  let mockStorage: MockStorageService;
  let mockNotification: MockNotificationService;

  beforeEach(() => {
    mockStorage = new MockStorageService();
    mockNotification = new MockNotificationService();
    service = new EvidenceService(mockStorage as any, mockNotification as any);
  });

  it('debe inicializarse con la lista de evidencias y calcular KPIs correctamente', () => {
    const list = service.evidences();
    expect(list.length).toBeGreaterThan(0);

    const kpis = service.kpis();
    expect(kpis.total).toBe(list.length);
    expect(kpis.pending + kpis.approved + kpis.rejected).toBe(kpis.total);
  });

  it('debe filtrar evidencias por término de búsqueda (código, título o proyecto)', () => {
    service.setSearch('FOT-024');
    expect(service.filteredEvidences().length).toBe(1);
    expect(service.filteredEvidences()[0].code).toBe('FOT-024');

    service.setSearch('Hospital');
    expect(service.filteredEvidences().some((e) => e.projectName.includes('Hospital'))).toBe(true);
  });

  it('debe filtrar evidencias por proyecto', () => {
    service.setFilter('projectId', 'p-1');
    const filtered = service.filteredEvidences();
    expect(filtered.every((e) => e.projectId === 'p-1')).toBe(true);
  });

  it('debe filtrar evidencias por asignación', () => {
    service.setFilter('assignmentId', 'asg-204');
    const filtered = service.filteredEvidences();
    expect(filtered.length).toBeGreaterThan(0);
    expect(filtered.every((e) => e.assignmentId === 'asg-204')).toBe(true);
  });

  it('debe filtrar evidencias por colaborador / responsable', () => {
    service.setFilter('collaboratorId', 'collab-2');
    const filtered = service.filteredEvidences();
    expect(filtered.length).toBeGreaterThan(0);
    expect(filtered.every((e) => e.authorId === 'collab-2')).toBe(true);
  });

  it('debe filtrar evidencias por estado ("pending", "approved", "rejected")', () => {
    service.setFilter('status', 'approved');
    const filtered = service.filteredEvidences();
    expect(filtered.length).toBeGreaterThan(0);
    expect(filtered.every((e) => e.status === 'approved')).toBe(true);
  });

  it('debe restablecer los filtros con resetFilters()', () => {
    service.setSearch('algo inexistente');
    service.setFilter('status', 'approved');
    expect(service.hasActiveFilters()).toBe(true);

    service.resetFilters();
    expect(service.hasActiveFilters()).toBe(false);
    expect(service.filteredEvidences().length).toBe(service.evidences().length);
  });

  it('debe cambiar y persistir el modo de visualización ("grid" y "list")', () => {
    expect(service.viewMode()).toBe('grid');
    service.setViewMode('list');
    expect(service.viewMode()).toBe('list');
    expect(mockStorage.read('opera_evidences_view_mode')).toBe('list');
  });

  it('debe aprobar una evidencia técnica y actualizar su estado a "approved"', () => {
    const success = service.approveEvidence({
      evidenceId: 'evid-024',
      reviewerName: 'Director de Obra',
      note: 'Inspección conforme con plano de obra.',
    });

    expect(success).toBe(true);
    const updated = service.getEvidenceById('evid-024');
    expect(updated?.status).toBe('approved');
    expect(updated?.review?.status).toBe('approved');
    expect(updated?.review?.reviewedBy).toBe('Director de Obra');
  });

  it('debe solicitar correcciones y cambiar el estado a "rejected" con observaciones', () => {
    const success = service.requestCorrections({
      evidenceId: 'evid-024',
      reason: 'Punto de empalme desenfocado.',
      deadline: '30 oct 2026',
      reviewerName: 'Supervisión Técnica',
    });

    expect(success).toBe(true);
    const updated = service.getEvidenceById('evid-024');
    expect(updated?.status).toBe('rejected');
    expect(updated?.review?.status).toBe('rejected');
    expect(updated?.review?.requestedChanges).toContain('desenfocado');
  });

  it('debe permitir añadir comentarios a una evidencia existente', () => {
    const ok = service.addComment('evid-024', 'Carlos Pérez', 'CP', 'Comentario de prueba en terreno.');
    expect(ok).toBe(true);

    const updated = service.getEvidenceById('evid-024');
    expect(updated?.comments.some((c) => c.content.includes('Comentario de prueba'))).toBe(true);
  });

  it('debe crear una nueva evidencia fotográfica e incorporarla al inicio de la lista', () => {
    const initialCount = service.evidences().length;
    const created = service.createEvidence({
      title: 'Nueva prueba de presión',
      description: 'Manómetro en 45 PSI estable.',
      projectId: 'p-1',
      assignmentId: 'asg-204',
      latitude: 10.9685,
      longitude: -74.7813,
    });

    expect(created).toBeDefined();
    expect(service.evidences().length).toBe(initialCount + 1);
    expect(service.evidences()[0].id).toBe(created.id);
    expect(created.title).toBe('Nueva prueba de presión');
  });
});
