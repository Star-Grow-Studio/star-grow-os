import { TestBed } from '@angular/core/testing';
import { of, throwError, type Observable } from 'rxjs';

import type { DashboardOverview } from '../models/dashboard.model';
import { DashboardApi } from './dashboard-api';
import { DashboardService } from './dashboard.service';

const OVERVIEW: DashboardOverview = {
  scope: 'tenant',
  period: { from: '2026-09-19', to: '2026-09-26' },
  options: { projects: [], employees: [], activities: [] },
  summary: {
    completedProjects: 3,
    overdueAssignments: 0,
    overduePending: 0,
    standByAssignments: 0,
    openRequests: 0,
    readyReports: 0,
    activeProjects: 5,
    pendingAssignments: 20,
    runningAssignments: 4,
    completedAssignments: 4,
    activeCollaborators: 12,
    pendingEvidence: 3,
  },
  analytics: {
    productivity: {
      points: [
        { label: 'Lun', value: 12000 },
        { label: 'Mar', value: 8900 },
      ],
    },
    compliance: { onTime: 3, late: 1, overdue: 0, onTrack: 2, total: 6, rate: 75 },
    projectActivity: [
      { id: 'p-1', name: 'Proyecto A', code: 'P-1', due: 3, done: 2, overdue: 0, evidences: 4, progress: 67 },
      { id: 'p-2', name: 'Proyecto B', code: 'P-2', due: 1, done: 1, overdue: 0, evidences: 1, progress: 100 },
    ],
    recentAssignments: [
      {
        id: 'w-1',
        code: 'A-001',
        priority: 'Media',
        progress: 50,
        overdue: false,
        projectName: 'Proyecto A',
        activity: 'Limpieza área común',
        employee: 'Carlos Pérez',
        status: 'in_progress',
        dueDate: '2026-09-28',
      },
    ],
    recentNotifications: [
      {
        id: 'n-1',
        title: 'Asignación completada',
        detail: 'Carlos Pérez · Proyecto A',
        occurredAt: '2026-09-26T10:00:00.000Z',
        tone: 'success',
        icon: 'check-circle',
        unread: true,
      },
    ],
  },
  updatedAt: '2026-09-26T10:05:00.000Z',
};

/** Puerto simulado que registra las consultas recibidas. */
class FakeDashboardApi extends DashboardApi {
  calls = 0;

  constructor(private readonly failure: Error | null = null) {
    super();
  }

  override loadOverview(): Observable<DashboardOverview> {
    this.calls += 1;

    return this.failure ? throwError(() => this.failure) : of(OVERVIEW);
  }
}

function setup(api: FakeDashboardApi): DashboardService {
  TestBed.configureTestingModule({
    providers: [DashboardService, { provide: DashboardApi, useValue: api }],
  });

  return TestBed.inject(DashboardService);
}

describe('DashboardService', () => {
  it('expone el contenido del panel tras la carga', () => {
    const service = setup(new FakeDashboardApi());

    service.load();

    expect(service.status()).toBe('loaded');
    expect(service.summary()?.activeProjects).toBe(5);
    expect(service.analytics()?.projectActivity).toHaveLength(2);
    expect(service.analytics()?.compliance?.rate).toBe(75);
    expect(service.analytics()?.recentNotifications).toHaveLength(1);
    expect(service.failed()).toBe(false);
  });

  it('no vuelve a consultar si ya hay datos, salvo que se fuerce', () => {
    const api = new FakeDashboardApi();
    const service = setup(api);

    service.load();
    service.load();

    expect(api.calls).toBe(1);

    service.load({ force: true });

    expect(api.calls).toBe(2);
  });

  it('deja el estado en error si la consulta falla', () => {
    const service = setup(new FakeDashboardApi(new Error('sin conexión')));

    service.load();

    expect(service.failed()).toBe(true);
    expect(service.loading()).toBe(false);
    expect(service.summary()).toBeNull();
    expect(service.analytics()).toBeNull();
  });
});
