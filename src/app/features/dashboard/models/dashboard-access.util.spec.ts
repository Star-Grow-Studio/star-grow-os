import { Permission } from '@core/permissions/models/permission.model';
import type { TenantFeatureKey } from '@core/tenant/models/tenant-features.model';

import type { DashboardAccessContext } from './dashboard-access.util';
import { filterAccessible } from './dashboard-access.util';
import { DASHBOARD_QUICK_ACTIONS, createDashboardMetrics } from './dashboard-kpis';
import type { DashboardSummary } from './dashboard.model';

const SUMMARY: DashboardSummary = {
  activeProjects: 5,
  pendingAssignments: 20,
  runningAssignments: 4,
  completedAssignments: 4,
  activeCollaborators: 12,
  pendingEvidence: 3,
  completedProjects: 2,
  overdueAssignments: 4,
  overduePending: 3,
  standByAssignments: 2,
  openRequests: 0,
  readyReports: 1,
};

/** Contexto de acceso controlable desde el test. */
function accessContext(
  features: readonly TenantFeatureKey[],
  permissions: readonly Permission[],
): DashboardAccessContext {
  return {
    isFeatureEnabled: (feature) => features.includes(feature),
    hasAnyPermission: (required) => required.some((permission) => permissions.includes(permission)),
  };
}

describe('createDashboardMetrics', () => {
  it('traduce las cifras del resumen en tarjetas con su lectura', () => {
    const metrics = createDashboardMetrics(SUMMARY, 'tenant');
    const active = metrics.find((metric) => metric.id === 'active-projects');

    expect(metrics).toHaveLength(5);
    expect(active?.value).toBe(5);
    expect(active?.hint).toBe('En curso ahora');
    expect(metrics.find((metric) => metric.id === 'running-assignments')?.hint).toBe(
      '1 vencida',
    );
    expect(metrics.find((metric) => metric.id === 'pending-assignments')?.hint).toBe('3 vencidas');
    const calm = createDashboardMetrics({ ...SUMMARY, overdueAssignments: 3 }, 'tenant');
    expect(calm.find((metric) => metric.id === 'running-assignments')?.hint).toBe('2 en espera');
  });

  it('cada rol recibe solo las tarjetas que puede responder', () => {
    const employee = createDashboardMetrics(
      { ...SUMMARY, activeProjects: null, activeCollaborators: null },
      'own',
    );
    const owner = createDashboardMetrics(
      {
        ...SUMMARY,
        pendingAssignments: null,
        runningAssignments: null,
        completedAssignments: null,
        overdueAssignments: null,
        activeCollaborators: null,
      },
      'none',
    );

    expect(employee.map((metric) => metric.label)).toEqual([
      'Mis pendientes',
      'Mis labores en curso',
      'Mis completadas',
      'Mis vencidas',
    ]);
    expect(owner.map((metric) => metric.id)).toEqual([
      'active-projects',
      'completed-projects',
      'ready-reports',
    ]);
  });

  it('declara el módulo y el permiso necesarios en cada métrica', () => {
    const metrics = createDashboardMetrics(SUMMARY, 'tenant');

    expect(metrics.every((metric) => metric.feature !== undefined)).toBe(true);
    expect(metrics.every((metric) => (metric.permissions?.length ?? 0) > 0)).toBe(true);
  });
});

describe('filterAccessible', () => {
  it('oculta los bloques cuyos módulos no están contratados', () => {
    const metrics = createDashboardMetrics(SUMMARY, 'tenant');
    const visible = filterAccessible(
      metrics,
      accessContext(['projects', 'assignments'], [
        Permission.PROJECT_VIEW,
        Permission.ASSIGNMENT_VIEW,
        Permission.EMPLOYEE_VIEW,
        Permission.EVIDENCE_VIEW,
      ]),
    );

    expect(visible.map((metric) => metric.id)).toEqual([
      'active-projects',
      'pending-assignments',
      'running-assignments',
      'completed-assignments',
    ]);
  });

  it('oculta los bloques sin permiso aunque el módulo esté activo', () => {
    const metrics = createDashboardMetrics(SUMMARY, 'tenant');
    const visible = filterAccessible(
      metrics,
      accessContext(
        ['projects', 'assignments', 'employees', 'evidence'],
        [Permission.PROJECT_VIEW],
      ),
    );

    expect(visible.map((metric) => metric.id)).toEqual(['active-projects']);
  });

  it('un colaborador sólo ve los atajos que puede ejecutar', () => {
    const actions = filterAccessible(
      DASHBOARD_QUICK_ACTIONS,
      accessContext(
        ['projects', 'assignments', 'employees', 'evidence', 'reports'],
        [Permission.EVIDENCE_MANAGE, Permission.PROJECT_VIEW],
      ),
    );

    expect(actions.map((action) => action.id)).toEqual(['upload-evidence']);
  });

  it('el administrador ve todos los atajos disponibles', () => {
    const actions = filterAccessible(
      DASHBOARD_QUICK_ACTIONS,
      accessContext(
        ['projects', 'assignments', 'employees', 'evidence', 'reports'],
        [
          Permission.PROJECT_CREATE,
          Permission.ASSIGNMENT_MANAGE,
          Permission.EVIDENCE_MANAGE,
          Permission.EMPLOYEE_MANAGE,
          Permission.REPORT_VIEW,
        ],
      ),
    );

    expect(actions).toHaveLength(DASHBOARD_QUICK_ACTIONS.length);
  });
});
