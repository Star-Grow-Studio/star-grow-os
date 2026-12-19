import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiService } from '@core/http/api.service';
import { NotificationService } from '@core/notifications/services/notification.service';
import { PermissionService } from '@core/permissions/services/permission.service';

import { ReportsListPage } from './reports-list.page';

const report = (id: string) => ({
  id, projectId: 'p1', projectName: 'Torre', title: `Informe ${id}`, type: 'quality_audit', format: 'PDF',
  periodStart: '2026-12-01', periodEnd: '2026-12-15', status: 'ready', fileSizeBytes: 2048, downloadCount: 1,
  createdBy: 'u1', authorName: 'Ana', createdAt: new Date().toISOString(), companyName: 'Acme', header: '',
  summaryMetrics: {
    assignmentsTotal: 4, assignmentsCompleted: 3, evidencesCaptured: 2,
    nonCompliancesOpen: 0, nonCompliancesResolved: 1, complianceRate: 75,
  },
});

describe('ReportsListPage', () => {
  let permissions: string[];
  const api = {
    get: vi.fn((path: string) => of(path === '/reports' ? [report('r1')] : { items: [{ id: 'p1', name: 'Torre' }] })),
    post: vi.fn(() => of(report('r2'))),
    delete: vi.fn(() => of(undefined)),
    download: vi.fn(() => of(new Blob())),
  };

  async function create() {
    const fixture = TestBed.createComponent(ReportsListPage);
    await fixture.whenStable();
    return { page: fixture.componentInstance, root: fixture.nativeElement as HTMLElement };
  }

  beforeEach(() => {
    vi.clearAllMocks();
    permissions = ['reports:export'];
    TestBed.configureTestingModule({
      providers: [
        { provide: ApiService, useValue: api },
        { provide: NotificationService, useValue: { success: vi.fn() } },
        { provide: PermissionService, useValue: { hasBackendPermission: (p: string) => permissions.includes(p) } },
      ],
    });
  });

  it('muestra los informes del servidor con sus indicadores', async () => {
    const { page, root } = await create();
    expect(page.kpis).toMatchObject({ total: 1, thisMonth: 1, totalDownloads: 1, avgCompliance: 75 });
    expect(root.textContent).toContain('Informe r1');
    expect(root.textContent).toContain('2 KB');
    expect(root.textContent).toContain('01/12/2026 – 15/12/2026');
  });

  it('genera sin enviar lo que va vacío', async () => {
    const { page } = await create();
    page.handleGenerateReport({
      title: '', type: 'quality_audit', projectId: null, periodStart: '2026-12-01', periodEnd: '2026-12-15', format: 'PDF',
    });
    expect(api.post).toHaveBeenCalledWith('/reports', {
      type: 'quality_audit', periodStart: '2026-12-01', periodEnd: '2026-12-15', format: 'PDF',
    });
  });

  it('quien solo consulta no genera ni elimina', async () => {
    permissions = [];
    const { root } = await create();
    expect(root.textContent).not.toContain('Generar nuevo informe');
    expect(root.querySelector('[title="Eliminar informe"]')).toBeNull();
    expect(api.get).not.toHaveBeenCalledWith('/projects', expect.anything());
  });
});
