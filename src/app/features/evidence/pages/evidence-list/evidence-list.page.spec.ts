import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiService } from '@core/http/api.service';
import { NotificationService } from '@core/notifications/services/notification.service';
import { PermissionService } from '@core/permissions/services/permission.service';

import { EvidenceDetailPage } from '../evidence-detail/evidence-detail.page';
import { EvidenceListPage } from './evidence-list.page';

const evidence = (extra: object = {}) => ({
  id: 'a1', code: 'A-001', title: 'Tablero eléctrico', description: null, status: 'pending', photos: ['api/f/1'],
  projectId: 'p1', projectName: 'Torre', projectCode: 'T1', areaName: null, subareaName: null,
  authorId: 'u1', authorName: 'Ana Ruiz', authorRole: null, capturedAt: '2026-12-01T10:00:00Z',
  createdAt: '2026-12-01T10:00:00Z', fileSizeBytes: 100, mimeType: 'image/png', latitude: null, longitude: null,
  note: null, deadline: null, reviewedAt: null, reviewedBy: null, comments: [], ...extra,
});

describe('Evidencias', () => {
  let permissions: string[];
  const api = {
    get: vi.fn(() => of([evidence()])),
    post: vi.fn(() => of(evidence({ status: 'approved', reviewedAt: '2026-12-02T10:00:00Z', reviewedBy: 'Admin' }))),
    resolve: (path: string) => `http://api${path}`,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    permissions = ['assignments:read-all', 'evidence:review'];
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ApiService, useValue: api },
        { provide: NotificationService, useValue: { success: vi.fn() } },
        { provide: PermissionService, useValue: { hasBackendPermission: (p: string) => permissions.includes(p) } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 'a1' } } } },
      ],
    });
  });

  it('lista lo que entrega el servidor y abre su detalle', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(EvidenceListPage);
    await fixture.whenStable();
    const page = fixture.componentInstance;
    expect(page.totalItems()).toBe(1);
    expect(page.filteredEvidences()[0].thumbnailUrl).toBe('http://api/api/f/1');
    expect(page.canFilterByCollaborator()).toBe(true);
    page.openPreview(page.filteredEvidences()[0]);
    expect(navigate).toHaveBeenCalledWith(['/app/evidence', 'a1']);
  });

  it('quien revisa puede aprobar', async () => {
    const fixture = TestBed.createComponent(EvidenceDetailPage);
    await fixture.whenStable();
    fixture.componentInstance.handleApprove();
    await fixture.whenStable();
    expect(api.post).toHaveBeenCalledWith('/evidence/a1/approve');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Aprobada por');
  });

  it('quien no revisa solo consulta y comenta', async () => {
    permissions = [];
    const fixture = TestBed.createComponent(EvidenceDetailPage);
    await fixture.whenStable();
    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain('Comentar');
    expect(text).not.toContain('Aprobar evidencia');
    expect(text).not.toContain('Solicitar correcciones');
  });
});
