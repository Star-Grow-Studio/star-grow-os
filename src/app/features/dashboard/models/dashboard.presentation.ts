import type { BadgeVariant } from '@shared/components/badge/badge.component';

import type {
  DashboardAssignmentStatus,
  DashboardCompliance,
  DashboardProjectStatus,
} from './dashboard.model';

/** Presentación de un estado de proyecto. */
export interface ProjectStatusPresentation {
  readonly label: string;
  readonly tone: BadgeVariant;
}

/**
 * Traducción de estado → etiqueta y tono.
 * El estado nunca se comunica sólo con color: siempre lleva texto.
 */
export const PROJECT_STATUS_PRESENTATION: Readonly<
  Record<DashboardProjectStatus, ProjectStatusPresentation>
> = {
  not_started: { label: 'Sin iniciar', tone: 'neutral' },
  in_progress: { label: 'En curso', tone: 'info' },
  at_risk: { label: 'En riesgo', tone: 'warning' },
  completed: { label: 'Completado', tone: 'success' },
  cancelled: { label: 'Cancelado', tone: 'danger' },
};

/** Presentación del estado recibido (con respaldo neutro ante valores nuevos). */
export function projectStatusPresentation(status: DashboardProjectStatus): ProjectStatusPresentation {
  return PROJECT_STATUS_PRESENTATION[status] ?? PROJECT_STATUS_PRESENTATION.not_started;
}

/** Presentación de un estado de asignación. */
export interface AssignmentStatusPresentation {
  readonly label: string;
  readonly tone: BadgeVariant;
}

/** Traducción de estado de asignación → etiqueta y tono. */
export const ASSIGNMENT_STATUS_PRESENTATION: Readonly<
  Record<DashboardAssignmentStatus, AssignmentStatusPresentation>
> = {
  pending: { label: 'Pendiente', tone: 'neutral' },
  in_progress: { label: 'En curso', tone: 'info' },
  completed: { label: 'Completada', tone: 'success' },
  stand_by: { label: 'En espera', tone: 'warning' },
  cancelled: { label: 'Cancelada', tone: 'danger' },
};

/** Presentación del estado de asignación recibido. */
export function assignmentStatusPresentation(
  status: DashboardAssignmentStatus,
): AssignmentStatusPresentation {
  return ASSIGNMENT_STATUS_PRESENTATION[status] ?? ASSIGNMENT_STATUS_PRESENTATION.pending;
}

/** Serie del gráfico «Cumplimiento del periodo»: orden, color y lectura. */
export interface ComplianceSeries {
  readonly key: keyof Pick<DashboardCompliance, 'onTime' | 'late' | 'overdue' | 'onTrack'>;
  readonly label: string;
  /** Tono de la serie: siempre un token semántico, nunca un color literal. */
  readonly tone: string;
}

/** De lo resuelto a lo pendiente; los colores son los de la leyenda. */
export const COMPLIANCE_SERIES: readonly ComplianceSeries[] = [
  { key: 'onTime', label: 'A tiempo', tone: 'var(--color-success)' },
  { key: 'late', label: 'Con retraso', tone: 'var(--color-warning)' },
  { key: 'overdue', label: 'Vencidas', tone: 'var(--color-danger)' },
  { key: 'onTrack', label: 'En plazo', tone: 'var(--color-info)' },
];
