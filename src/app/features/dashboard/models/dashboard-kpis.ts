import { Permission } from '@core/permissions/models/permission.model';
import type { IconName } from '@shared/components/icon/icon-registry';
import type { StatTone, StatTrend } from '@shared/components/stat-card/stat-card.component';
import { APP_URLS } from '@shared/constants/route-paths';

import type { DashboardAccessRule } from './dashboard-access.util';
import type { DashboardSummary } from './dashboard.model';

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
 * Métricas del panel a partir de las cifras del tenant.
 *
 * Cada métrica responde a una pregunta útil («¿cuánto trabajo hay en marcha?»,
 * «¿qué está esperando mi revisión?»), no a «rellenar» la cuadrícula.
 */
export function createDashboardMetrics(summary: DashboardSummary): readonly DashboardMetric[] {
  return [
    {
      id: 'active-projects',
      label: 'Proyectos activos',
      value: summary.activeProjects,
      icon: 'folders',
      tone: 'primary',
      hint: 'En el portafolio actual',
      trend: { label: '+2 este mes', direction: 'up' },
      feature: 'projects',
      permissions: [Permission.PROJECT_VIEW],
    },
    {
      id: 'pending-assignments',
      label: 'Asignaciones pendientes',
      value: summary.pendingAssignments,
      icon: 'list-check',
      tone: 'warning',
      hint: 'Pendientes de iniciar',
      feature: 'assignments',
      permissions: [Permission.ASSIGNMENT_VIEW],
    },
    {
      id: 'running-assignments',
      label: 'Asignaciones en curso',
      value: summary.runningAssignments,
      icon: 'clipboard',
      tone: 'info',
      hint: 'Trabajo en progreso ahora',
      feature: 'assignments',
      permissions: [Permission.ASSIGNMENT_VIEW],
    },
    {
      id: 'completed-assignments',
      label: 'Asignaciones completadas',
      value: summary.completedAssignments,
      icon: 'check-circle',
      tone: 'success',
      hint: 'Cerradas este mes',
      trend: { label: '+4 este mes', direction: 'up' },
      feature: 'assignments',
      permissions: [Permission.ASSIGNMENT_VIEW],
    },
    {
      id: 'active-collaborators',
      label: 'Colaboradores activos',
      value: summary.activeCollaborators,
      icon: 'users',
      tone: 'neutral',
      hint: 'Con actividad reciente',
      feature: 'employees',
      permissions: [Permission.EMPLOYEE_VIEW],
    },
    // {
    //   id: 'pending-evidence',
    //   label: 'Evidencias por revisar',
    //   value: summary.pendingEvidence,
    //   icon: 'image',
    //   tone: 'warning',
    //   hint: 'Esperando validación',
    //   trend: { label: '-1 desde ayer', direction: 'down' },
    //   feature: 'evidence',
    //   permissions: [Permission.EVIDENCE_VIEW],
    // },
  ];
}

/**
 * Accesos directos del panel.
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
    route: APP_URLS.app.projects,
    feature: 'projects',
    permissions: [Permission.PROJECT_MANAGE],
  },
  {
    id: 'upload-evidence',
    label: 'Registrar evidencia',
    description: 'Adjunta el avance de una asignación',
    icon: 'image',
    route: APP_URLS.app.evidence,
    feature: 'evidence',
    permissions: [Permission.EVIDENCE_MANAGE],
  },
  {
    id: 'manage-team',
    label: 'Gestionar colaboradores',
    description: 'Altas, roles y disponibilidad',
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
