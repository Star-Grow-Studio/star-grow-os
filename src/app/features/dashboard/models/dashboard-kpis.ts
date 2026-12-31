import { Permission } from '@core/permissions/models/permission.model';
import type { IconName } from '@shared/components/icon/icon-registry';
import type { StatTone, StatTrend } from '@shared/components/stat-card/stat-card.component';
import { APP_URLS } from '@shared/constants/route-paths';

import type { DashboardAccessRule } from './dashboard-access.util';
import type { DashboardScope, DashboardSummary } from './dashboard.model';

/** Métrica de cabecera junto con sus requisitos de visibilidad. */
export interface DashboardMetric extends DashboardAccessRule {
  readonly id: string;
  readonly label: string;
  readonly value: number;
  readonly icon: IconName;
  readonly tone: StatTone;
  readonly hint: string;
  readonly trend?: StatTrend;
}

/** Acceso directo a un módulo desde el panel. */
export interface DashboardQuickAction extends DashboardAccessRule {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly icon: IconName;
  readonly route: string;
}

/**
 * Métricas del panel. Una cifra en `null` no le corresponde a quien consulta, así
 * que su tarjeta no existe: cada rol ve solo las preguntas que puede responder.
 */
export function createDashboardMetrics(
  summary: DashboardSummary,
  scope: DashboardScope,
): readonly DashboardMetric[] {
  const own = scope === 'own';
  // Cada tarjeta avisa solo de lo vencido que ella misma cuenta.
  const overduePending = summary.overduePending ?? 0;
  const overdueRunning = (summary.overdueAssignments ?? 0) - overduePending;
  const standBy = summary.standByAssignments ?? 0;
  const late = (count: number) => (count === 1 ? '1 vencida' : `${count} vencidas`);
  const cards: readonly (Omit<DashboardMetric, 'value'> & { readonly value: number | null })[] = [
    {
      id: 'active-projects',
      label: 'Proyectos activos',
      value: summary.activeProjects,
      icon: 'folders',
      tone: 'primary',
      hint: 'En curso ahora',
      feature: 'projects',
      permissions: [Permission.PROJECT_VIEW],
    },
    {
      id: 'completed-projects',
      label: 'Proyectos completados',
      // Solo para quien sigue proyectos sin ejecutar asignaciones.
      value: scope === 'none' ? summary.completedProjects : null,
      icon: 'check-circle',
      tone: 'success',
      hint: 'De tu portafolio',
      feature: 'projects',
      permissions: [Permission.PROJECT_VIEW],
    },
    {
      id: 'pending-assignments',
      label: own ? 'Mis pendientes' : 'Asignaciones pendientes',
      value: summary.pendingAssignments,
      icon: 'list-check',
      tone: 'warning',
      hint: overduePending > 0 && !own ? late(overduePending) : 'Por iniciar',
      feature: 'assignments',
      permissions: [Permission.ASSIGNMENT_VIEW],
    },
    {
      id: 'running-assignments',
      label: own ? 'Mis labores en curso' : 'Asignaciones en curso',
      value: summary.runningAssignments,
      icon: 'clipboard',
      tone: 'info',
      hint: overdueRunning > 0 && !own ? late(overdueRunning) : standBy > 0 ? `${standBy} en espera` : 'En ejecución',
      feature: 'assignments',
      permissions: [Permission.ASSIGNMENT_VIEW],
    },
    {
      id: 'completed-assignments',
      label: own ? 'Mis completadas' : 'Asignaciones completadas',
      value: summary.completedAssignments,
      icon: 'check-circle',
      tone: 'success',
      hint: 'En el periodo',
      feature: 'assignments',
      permissions: [Permission.ASSIGNMENT_VIEW],
    },
    {
      id: 'overdue-assignments',
      label: 'Mis vencidas',
      value: own ? summary.overdueAssignments : null,
      icon: 'alert',
      tone: 'warning',
      hint: 'Pasaron su fecha límite',
      feature: 'assignments',
      permissions: [Permission.ASSIGNMENT_VIEW],
    },
    {
      id: 'active-collaborators',
      label: 'Usuarios activos',
      value: summary.activeCollaborators,
      icon: 'users',
      tone: 'neutral',
      hint: 'Con cuenta activa',
      feature: 'employees',
      permissions: [Permission.EMPLOYEE_VIEW],
    },
    {
      id: 'ready-reports',
      label: 'Informes disponibles',
      value: scope === 'none' ? summary.readyReports : null,
      icon: 'chart',
      tone: 'info',
      hint: 'Listos para consultar',
      feature: 'reports',
      permissions: [Permission.REPORT_VIEW],
    },
  ];

  return cards.filter((card): card is DashboardMetric => card.value !== null);
}

/**
 * Accesos directos del panel según el diseño en Figma.
 *
 * Cada uno exige el permiso de *gestión* correspondiente (no basta con verlo) y
 * que el módulo esté contratado.
 */
export const DASHBOARD_QUICK_ACTIONS: readonly DashboardQuickAction[] = [
  {
    id: 'new-project',
    label: 'Nuevo proyecto',
    description: 'Planifica un proyecto y sus hitos',
    icon: 'plus',
    route: `${APP_URLS.app.projects}/new`,
    feature: 'projects',
    permissions: [Permission.PROJECT_CREATE],
  },
  {
    id: 'assign-activity',
    label: 'Asignar',
    description: 'Asigna actividades a usuarios',
    icon: 'clipboard',
    route: APP_URLS.app.assignments,
    feature: 'assignments',
    permissions: [Permission.ASSIGNMENT_MANAGE],
  },
  {
    id: 'upload-evidence',
    label: 'Registrar evidencia',
    description: 'Toma una fotografía del avance',
    icon: 'image',
    route: APP_URLS.app.evidence,
    feature: 'evidence',
    permissions: [Permission.EVIDENCE_MANAGE],
  },
  {
    id: 'manage-team',
    label: 'Usuarios y permisos',
    description: 'Altas, grupos y disponibilidad',
    icon: 'users',
    route: APP_URLS.app.employees,
    feature: 'employees',
    permissions: [Permission.EMPLOYEE_MANAGE],
  },
  {
    id: 'open-reports',
    label: 'Consultar informes',
    description: 'Avance y productividad del periodo',
    icon: 'chart',
    route: APP_URLS.app.reports,
    feature: 'reports',
    permissions: [Permission.REPORT_VIEW],
  },
];
