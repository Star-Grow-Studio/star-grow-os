import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiService } from '@core/http/api.service';
import { NotificationService } from '@core/notifications/services/notification.service';
import { PermissionService } from '@core/permissions/services/permission.service';

import { RequestsService } from './requests.service';

const item = (id: string, changes: object = {}) => ({
  id,
  radicado: `NOV-${id}`,
  projectId: 'p1',
  requesterName: 'Mariana',
  spaceLocation: 'Local 104',
  description: 'Fuga',
  category: 'maintenance',
  status: 'RECEIVED',
  priority: 'medium',
  ...changes,
});

describe('RequestsService', () => {
  const api = {
    get: vi.fn(),
    patch: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    resolve: (path: string) => `http://api${path}`,
  };
  const notifications = { success: vi.fn(), error: vi.fn() };
  let service: RequestsService;

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: ApiService, useValue: api },
        { provide: NotificationService, useValue: notifications },
        { provide: PermissionService, useValue: { hasAnyPermission: () => true } },
      ],
    });
    service = TestBed.inject(RequestsService);
    api.get.mockReturnValue(of([item('1'), item('2', { status: 'RESOLVED', requesterName: 'Carlos' })]));
    service.load();
  });

  it('carga la bandeja, calcula los indicadores y filtra', () => {
    expect(service.kpis()).toMatchObject({ total: 2, pendingValidation: 1, resolved: 1 });
    expect(service.getRequests({ search: 'carlos' }).map((r) => r.id)).toEqual(['2']);
    expect(service.getRequests({ status: 'RECEIVED', projectId: 'all' }).map((r) => r.id)).toEqual(['1']);
    expect(service.getRequestById('1')?.categoryLabel).toBeTruthy();
  });

  it('completa las direcciones de los adjuntos al abrir una solicitud', () => {
    api.get.mockReturnValue(of(item('1', { attachments: [{ id: 'f', url: 'files/f?sig=x' }] })));
    service.loadOne('1').subscribe();
    expect(service.getRequestById('1')?.attachments[0].url).toBe('http://api/files/f?sig=x');
  });

  it('envía el motivo como nota al cambiar el estado', () => {
    api.patch.mockReturnValue(of(item('1', { status: 'REJECTED' })));
    service.changeStatus('1', { newStatus: 'REJECTED', rejectionReason: 'No aplica' });
    expect(api.patch).toHaveBeenCalledWith(
      '/requests/1/status',
      { status: 'REJECTED', note: 'No aplica' },
      expect.anything(),
    );
    expect(service.getRequestById('1')?.status).toBe('REJECTED');
  });

  it('avisa el error del servidor y no confirma la nota', () => {
    api.post.mockReturnValue(throwError(() => ({ userMessage: 'Sin permiso' })));
    let ok: boolean | undefined;
    service.addActivity('1', { type: 'internal_note', content: 'x' }).subscribe((value) => (ok = value));
    expect(ok).toBe(false);
    expect(notifications.error).toHaveBeenCalledWith('Sin permiso');
  });
});
