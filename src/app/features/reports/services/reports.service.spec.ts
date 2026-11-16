import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ReportsService } from './reports.service';
import type { StorageService } from '@core/storage/services/storage.service';
import type { NotificationService } from '@core/notifications/services/notification.service';
import type { GenerateReportDto } from '../models/report.model';

describe('ReportsService', () => {
  let service: ReportsService;
  let mockStorage: StorageService;
  let mockNotifications: NotificationService;

  beforeEach(() => {
    mockStorage = {
      read: vi.fn().mockReturnValue(null),
      write: vi.fn(),
      remove: vi.fn(),
      clear: vi.fn(),
    } as unknown as StorageService;

    mockNotifications = {
      success: vi.fn(),
      error: vi.fn(),
      warning: vi.fn(),
      info: vi.fn(),
    } as unknown as NotificationService;

    service = new ReportsService(mockStorage, mockNotifications);
  });

  it('inicializa con datos semilla y persiste en almacenamiento', () => {
    expect(service.reports().length).toBeGreaterThan(0);
    expect(mockStorage.write).toHaveBeenCalled();
  });

  it('calcula KPIs correctamente a partir del dataset de informes', () => {
    const kpis = service.kpis();
    expect(kpis.total).toBe(service.reports().length);
    expect(kpis.totalDownloads).toBeGreaterThanOrEqual(0);
    expect(kpis.avgCompliance).toBeGreaterThan(0);
  });

  it('filtra informes por texto de búsqueda', () => {
    service.setFilter('search', 'Nuvolí');
    const filtered = service.filteredReports();
    expect(filtered.every((r) => r.projectName.includes('Nuvolí') || r.title.includes('Nuvolí'))).toBe(true);
  });

  it('filtra informes por tipo específico', () => {
    service.setFilter('type', 'weekly_progress');
    const filtered = service.filteredReports();
    expect(filtered.every((r) => r.type === 'weekly_progress')).toBe(true);
  });

  it('restablece filtros correctamente', () => {
    service.setFilter('search', 'Semanal');
    service.setFilter('projectId', 'p-1');
    expect(service.hasActiveFilters()).toBe(true);

    service.resetFilters();
    expect(service.hasActiveFilters()).toBe(false);
    expect(service.filters().search).toBe('');
    expect(service.filters().projectId).toBe('all');
  });

  it('genera un nuevo informe técnico y notifica al usuario', () => {
    const initialCount = service.reports().length;
    const dto: GenerateReportDto = {
      type: 'quality_audit',
      projectId: 'p-1',
      title: 'Auditoría Mensual Torre Norte',
      periodStart: '2026-11-01',
      periodEnd: '2026-11-14',
      format: 'PDF',
      includeEvidences: true,
      includeMetrics: true,
      includeSignatures: true,
    };

    const created = service.generateReport(dto);
    expect(created.id).toBeDefined();
    expect(created.title).toBe('Auditoría Mensual Torre Norte');
    expect(created.projectId).toBe('p-1');
    expect(service.reports().length).toBe(initialCount + 1);
    expect(mockNotifications.success).toHaveBeenCalled();
  });

  it('simula la descarga de un informe e incrementa el contador de descargas', () => {
    const firstReport = service.reports()[0];
    const initialDownloads = firstReport.downloadCount;

    service.downloadReport(firstReport.id, 'PDF');

    const updated = service.reports().find((r) => r.id === firstReport.id);
    expect(updated?.downloadCount).toBe(initialDownloads + 1);
    expect(mockNotifications.success).toHaveBeenCalled();
  });

  it('elimina un informe y actualiza el dataset', () => {
    const initialCount = service.reports().length;
    const target = service.reports()[0];

    service.deleteReport(target.id);

    expect(service.reports().length).toBe(initialCount - 1);
    expect(service.reports().find((r) => r.id === target.id)).toBeUndefined();
    expect(mockNotifications.success).toHaveBeenCalled();
  });
});
