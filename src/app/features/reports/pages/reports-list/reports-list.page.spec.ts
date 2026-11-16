import '@angular/compiler';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ReportsListPage } from './reports-list.page';
import { ReportsService } from '../../services/reports.service';
import type { StorageService } from '@core/storage/services/storage.service';
import type { NotificationService } from '@core/notifications/services/notification.service';
import type { GenerateReportDto } from '../../models/report.model';

describe('ReportsListPage', () => {
  let page: ReportsListPage;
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
    page = new ReportsListPage(service);
  });

  it('se inicializa con listado de informes y KPIs activos', () => {
    expect(page.reports.length).toBeGreaterThan(0);
    expect(page.filteredReports.length).toBe(page.reports.length);
    expect(page.kpis.total).toBe(page.reports.length);
  });

  it('gestiona la apertura y cierre del modal de generación', () => {
    expect(page.isGenerateModalOpen()).toBe(false);

    page.openGenerateModal();
    expect(page.isGenerateModalOpen()).toBe(true);

    page.closeGenerateModal();
    expect(page.isGenerateModalOpen()).toBe(false);
  });

  it('procesa la generación de un informe desde el modal y lo cierra', () => {
    const initialCount = page.reports.length;
    const dto: GenerateReportDto = {
      type: 'monthly_executive',
      projectId: 'p-2',
      title: 'Reporte Ejecutivo Q4 Connecta',
      periodStart: '2026-10-01',
      periodEnd: '2026-10-31',
      format: 'PDF',
      includeEvidences: true,
      includeMetrics: true,
      includeSignatures: true,
    };

    page.openGenerateModal();
    page.handleGenerateReport(dto);

    expect(page.isGenerateModalOpen()).toBe(false);
    expect(page.reports.length).toBe(initialCount + 1);
  });

  it('controla la previsualización del informe oficial', () => {
    const report = page.reports[0];
    expect(page.isPreviewModalOpen()).toBe(false);
    expect(page.reportToPreview()).toBeNull();

    page.openPreview(report);
    expect(page.isPreviewModalOpen()).toBe(true);
    expect(page.reportToPreview()?.id).toBe(report.id);

    page.closePreview();
    expect(page.isPreviewModalOpen()).toBe(false);
    expect(page.reportToPreview()).toBeNull();
  });

  it('controla el diálogo de confirmación para eliminar informes', () => {
    const report = page.reports[0];
    const initialCount = page.reports.length;

    page.requestDelete(report);
    expect(page.reportPendingDelete()?.id).toBe(report.id);

    page.confirmDelete();
    expect(page.reportPendingDelete()).toBeNull();
    expect(page.reports.length).toBe(initialCount - 1);
  });
});
