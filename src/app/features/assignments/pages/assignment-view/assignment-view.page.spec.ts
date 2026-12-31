import '@angular/compiler';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { describe, it, expect, vi } from 'vitest';
import { EMPTY, of } from 'rxjs';

import { DateFormatService } from '@core/preferences/date-format.service';
import { SessionService } from '@core/auth/services/session.service';
import { Outbox } from '@core/offline/outbox.service';
import { PermissionService } from '@core/permissions/services/permission.service';
import { UserRole } from '@core/permissions/models/role.model';

import { AssignmentViewPage } from './assignment-view.page';
import {
  AssignmentsApiService,
  type Assignment,
  type AssignmentHistory,
} from '../../services/assignments-api.service';
import { NotificationService } from '@core/notifications/services/notification.service';

const HISTORY: AssignmentHistory = { nonCompliances: [], reopenings: [], changes: [] };

const assignment = (overrides: Partial<Assignment> = {}): Assignment => ({
  id: 'asg-1',
  code: 'A-001',
  title: 'Revisar fachada',
  description: null,
  priority: 'Alta',
  status: 'stand_by',
  overdue: false,
  hasNonCompliance: true,
  reopenedAt: null,
  progress: 50,
  startDate: null,
  dueDate: '2030-01-01',
  estimatedMinutes: 60,
  projectId: 'proj-1',
  projectName: 'Obra Central',
  projectCode: 'OB-1',
  createdAt: '2026-12-01T10:00:00Z',
  createdByName: 'Admin Demo',
  startedAt: '2026-12-02T10:00:00Z',
  completedAt: null,
  areaId: null,
  areaName: null,
  subareaId: null,
  subareaName: null,
  assigneeId: 'emp-1',
  assigneeName: 'Ana Ríos',
  evidencesCount: 0,
  latitude: null,
  longitude: null,
  radiusMeters: 150,
  tasks: [{ id: 'task-1', title: 'Limpiar', completed: false }],
  ...overrides,
});

describe('AssignmentViewPage', () => {
  let page: AssignmentViewPage;
  let api: {
    get: ReturnType<typeof vi.fn>;
    history: ReturnType<typeof vi.fn>;
    feedback: ReturnType<typeof vi.fn>;
    evidences: ReturnType<typeof vi.fn>;
    requestPhotos: ReturnType<typeof vi.fn>;
    changes: ReturnType<typeof vi.fn>;
    resume: ReturnType<typeof vi.fn>;
  };

  const setup = ({ canManage = true, status = 'stand_by' as const } = {}) => {
    TestBed.resetTestingModule();
    // Como en el servidor: `get` refleja el estado vigente y `resume` lo cambia.
    let currentStatus: Assignment['status'] = status;
    api = {
      get: vi.fn(() => of(assignment({ status: currentStatus }))),
      history: vi.fn(() => of(HISTORY)),
      feedback: vi.fn(() => of([])),
      evidences: vi.fn(() => of([])),
      requestPhotos: vi.fn(() => of([])),
      changes: vi.fn(() => EMPTY),
      resume: vi.fn(() => {
        currentStatus = 'in_progress';
        return of(assignment({ status: currentStatus, hasNonCompliance: false }));
      }),
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: AssignmentsApiService, useValue: api },
        {
          provide: Outbox,
          useValue: { items: () => [], failed: () => [], waiting: () => [], sending: () => false, whenDelivered: vi.fn() },
        },
        {
          provide: SessionService,
          useValue: { user: () => ({ id: 'emp-1', firstName: 'Ana', lastName: 'Ríos' }) },
        },
        {
          provide: PermissionService,
          useValue: {
            primaryRole: () => UserRole.TENANT_ADMIN,
            allows: (_: unknown, permission: string) => canManage && ['assignments:edit', 'assignments:reopen'].includes(permission),
          },
        },
        {
          provide: DateFormatService,
          useValue: { date: () => '2026-12-21', dateTime: () => '2026-12-21 10:00' },
        },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { queryParamMap: { get: () => null } },
            paramMap: of({ get: (key: string) => (key === 'id' ? 'asg-1' : null) }),
          },
        },
      ],
    });
    page = TestBed.runInInjectionContext(() => new AssignmentViewPage());
  };

  it('ofrece reanudar una asignación en espera y la muestra detenida', () => {
    setup();

    expect(page['statusPanel']()).toMatchObject({ tone: 'warning', eyebrow: 'En espera', resume: true });

    expect(page['assignment']()?.status).toBe('stand_by');
    expect(page['canResume']()).toBe(true);
    expect(page['canEdit']()).toBe(true);
    expect(page['steps']()).toEqual([
      { label: 'En curso', state: 'done' },
      { label: 'En espera', state: 'rejected' },
    ]);
  });

  it('reanudar vuelve al ciclo activo, avisa y deja de ofrecerse', () => {
    setup();

    page['onResume']();

    expect(api.resume).toHaveBeenCalledWith('asg-1');
    expect(TestBed.inject(NotificationService).notifications().map((n) => n.message)).toContain(
      'Asignación reanudada.',
    );
    expect(page['statusPanel']()?.eyebrow).not.toBe('En espera');
    expect(page['assignment']()?.status).toBe('in_progress');
    expect(page['canResume']()).toBe(false);
  });

  it('quien no gestiona asignaciones no puede reanudar', () => {
    setup({ canManage: false });

    expect(page['canResume']()).toBe(false);
  });
});
