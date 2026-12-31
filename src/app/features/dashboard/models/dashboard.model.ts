import type { IconName } from '@shared/components/icon/icon-registry';

/** Estado de un proyecto dentro del panel. */
export type DashboardProjectStatus =
  | 'not_started'
  | 'in_progress'
  | 'at_risk'
  | 'completed'
  | 'cancelled';

/** Punto de la serie de productividad (un día del periodo). */
export interface ProductivityPoint {
  /** Etiqueta del eje de categorías («Lun», «Mar»…). */
  readonly label: string;
  readonly value: number;
}

/** Productividad del equipo a lo largo del periodo. */
export interface DashboardProductivity {
  readonly points: readonly ProductivityPoint[];
}

/**
 * Cumplimiento de las asignaciones que vencían en el periodo.
 *
 * Se mueve con el trabajo del día a día: cada cierre o vencimiento lo cambia.
 */
export interface DashboardCompliance {
  /** Cerradas en o antes de su fecha límite. */
  readonly onTime: number;
  /** Cerradas después de su fecha límite. */
  readonly late: number;
  /** Vencidas y todavía abiertas. */
  readonly overdue: number;
  /** Abiertas y aún dentro de plazo. */
  readonly onTrack: number;
  readonly total: number;
  /** % a tiempo sobre lo que ya debía estar cerrado; `null` si aún no vence nada. */
  readonly rate: number | null;
}

/** Movimiento de un proyecto en el periodo. */
export interface DashboardProjectActivity {
  readonly id: string;
  readonly name: string;
  readonly code: string;
  /** Asignaciones que vencían en el periodo. */
  readonly due: number;
  /** De esas, las cerradas. */
  readonly done: number;
  /** De esas, las vencidas sin cerrar. */
  readonly overdue: number;
  /** Fotos de evidencia subidas en el periodo. */
  readonly evidences: number;
  /** `done / due` en %; `null` si nada vencía. */
  readonly progress: number | null;
}

/** Estado de una asignación. */
export type DashboardAssignmentStatus =
  | 'pending'
  | 'in_progress'
  | 'completed'
  | 'stand_by'
  | 'cancelled';

/** Asignación de trabajo resumida para el panel. */
export interface DashboardAssignment {
  readonly id: string;
  readonly code: string;
  readonly projectName: string;
  readonly projectCode?: string;
  readonly activity: string;
  readonly employee: string;
  readonly status: DashboardAssignmentStatus;
  readonly priority: string;
  readonly progress: number;
  /** `YYYY-MM-DD`. */
  readonly dueDate: string;
  readonly overdue: boolean;
}

/** Tono semántico de un aviso del panel. */
export type DashboardNotificationTone = 'info' | 'success' | 'warning' | 'danger';

/** Aviso reciente del tenant. */
export interface DashboardNotification {
  readonly id: string;
  readonly title: string;
  /** Detalle: quién, dónde, qué. El momento lo aporta la propia interfaz. */
  readonly detail: string;
  /** ISO 8601. */
  readonly occurredAt: string;
  readonly tone: DashboardNotificationTone;
  readonly icon: IconName;
  /** Sin leer: se destaca sobre el resto (mayor jerarquía visual). */
  readonly unread?: boolean;
}

/**
 * Bloques analíticos que el panel muestra bajo los indicadores.
 *
 * Cada bloque llega ya agregado desde la API del tenant; el componente decide
 * cómo se lee, no qué se cuenta.
 */
export interface DashboardAnalytics {
  readonly productivity: DashboardProductivity | null;
  readonly compliance: DashboardCompliance | null;
  readonly projectActivity: readonly DashboardProjectActivity[] | null;
  readonly recentAssignments: readonly DashboardAssignment[] | null;
  readonly recentNotifications: readonly DashboardNotification[];
}

/**
 * Cifras del panel.
 *
 * Es el contrato de datos: el backend devuelve números crudos y `null` en lo que
 * no le corresponde ver a quien consulta. Cómo se leen lo decide la interfaz.
 */
export interface DashboardSummary {
  readonly activeProjects: number | null;
  readonly completedProjects: number | null;
  readonly pendingAssignments: number | null;
  readonly runningAssignments: number | null;
  readonly completedAssignments: number | null;
  readonly overdueAssignments: number | null;
  /** De las vencidas, las que nadie ha iniciado. */
  readonly overduePending: number | null;
  readonly standByAssignments: number | null;
  readonly activeCollaborators: number | null;
  readonly pendingEvidence: number | null;
  readonly openRequests: number | null;
  readonly readyReports: number | null;
}

/** Alcance de las asignaciones que se están viendo. */
export type DashboardScope = 'tenant' | 'own' | 'none';

export interface DashboardChoice {
  readonly id: string;
  readonly label: string;
}

/** Valores elegibles en los filtros, dentro del alcance del usuario. */
export interface DashboardOptions {
  readonly projects: readonly DashboardChoice[];
  readonly employees: readonly DashboardChoice[];
  readonly activities: readonly DashboardChoice[];
}

/** Periodo y filtros de la consulta. Las fechas van como `yyyy-MM-dd`. */
export interface DashboardQuery {
  readonly from?: string;
  readonly to?: string;
  readonly projectIds?: readonly string[];
  readonly employeeIds?: readonly string[];
  readonly activities?: readonly string[];
  readonly projectStatuses?: readonly string[];
  readonly assignmentStatuses?: readonly string[];
}

/** Contenido completo del panel. */
export interface DashboardOverview {
  readonly scope: DashboardScope;
  readonly period: { readonly from: string; readonly to: string };
  readonly summary: DashboardSummary;
  readonly analytics: DashboardAnalytics;
  readonly options: DashboardOptions;
  /** ISO 8601 del momento en que se calcularon los datos. */
  readonly updatedAt: string;
}
