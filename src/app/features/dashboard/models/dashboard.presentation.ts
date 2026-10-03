import type { BadgeVariant } from '@shared/components/badge/badge.component';

import type {
  DashboardAssignmentStatus,
  DashboardProjectStatus,
  DashboardProjectStatusCounts,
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
  cancelled: { label: 'Cancelada', tone: 'danger' },
};

/** Presentación del estado de asignación recibido. */
export function assignmentStatusPresentation(
  status: DashboardAssignmentStatus,
): AssignmentStatusPresentation {
  return ASSIGNMENT_STATUS_PRESENTATION[status] ?? ASSIGNMENT_STATUS_PRESENTATION.pending;
}

/** Serie del gráfico «Estado de proyectos»: orden, color y lectura. */
export interface ProjectStatusSeries {
  readonly key: keyof DashboardProjectStatusCounts;
  readonly label: string;
  /** Tono de la serie: siempre un token semántico, nunca un color literal. */
  readonly tone: string;
}

/**
 * Categorías del gráfico de estados, en el orden en que se leen: de lo hecho a
 * lo descartado. Los colores son los mismos que usa la leyenda.
 */
export const PROJECT_STATUS_SERIES: readonly ProjectStatusSeries[] = [
  { key: 'completed', label: 'Completados', tone: 'var(--color-success)' },
  { key: 'inProgress', label: 'En curso', tone: 'var(--color-info)' },
  { key: 'notStarted', label: 'Sin iniciar', tone: 'var(--color-chart-neutral)' },
  { key: 'cancelled', label: 'Cancelados', tone: 'var(--color-warning)' },
];

/** Colores de los puntos de la serie de productividad (uno por día). */
const PRODUCTIVITY_SERIES_TONES: readonly string[] = [
  'var(--color-info)',
  'var(--color-accent)',
  'var(--color-success)',
  'var(--color-warning)',
  'var(--color-primary)',
  'var(--color-secondary)',
  'var(--color-danger)',
];

/** Color del punto y de la leyenda en la posición indicada (rota si hay más días). */
export function productivityToneAt(index: number): string {
  return PRODUCTIVITY_SERIES_TONES[index % PRODUCTIVITY_SERIES_TONES.length];
}

/**
 * Relleno de una barra: degradado vertical desde el tono de la serie (más claro
 * arriba) hacia el propio tono. Se calcula en CSS a partir del token, así que
 * responde igual al branding y al modo claro/oscuro.
 */
export function barFill(tone: string): string {
  return `linear-gradient(180deg, color-mix(in srgb, ${tone} 55%, var(--color-surface)) 0%, ${tone} 100%)`;
}

