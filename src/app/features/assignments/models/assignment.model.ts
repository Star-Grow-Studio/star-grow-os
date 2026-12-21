/**
 * Modelo de datos y tipos para el módulo de Asignaciones (Assignments).
 *
 * Sigue el esquema relacional de las tablas:
 * - `assignments`
 * - `tasks`
 * - `evidences`
 * - `non_compliances`
 * - `non_compliance_history`
 * - `assignment_status_history`
 * - `feedback`
 * - `notifications`
 */

export type AssignmentStatus =
  | 'in_progress'
  | 'completed'
  | 'pending'
  | 'overdue'
  | 'stand_by'
  | 'cancelled';

export type AssignmentPriority = 'Alta' | 'Media' | 'Baja';

export const MIN_EVIDENCES_PER_ASSIGNMENT = 2;
export const MAX_EVIDENCES_PER_ASSIGNMENT = 5;

/**
 * Tarea asociada a una asignación (tabla `tasks`).
 * Una asignación puede tener múltiples tareas asociadas.
 */
export interface AssignmentTask {
  readonly id: string;
  readonly assignmentId: string;
  readonly title: string;
  readonly description?: string | null;
  readonly completed: boolean;
  readonly estimatedMinutes?: number | null;
  readonly defaultEmployee?: string | null;
  readonly periodicity?: string | null;
  readonly completedAt?: string | null;
}

/**
 * Evidencia de obra fotográfica o documental (tabla `evidences`).
 */
export interface AssignmentEvidence {
  readonly id: string;
  readonly tenantId: string;
  readonly assignmentId: string;
  readonly uploadedBy: string;
  readonly storageKey: string;
  readonly fileName: string;
  readonly mimeType: string;
  readonly fileSizeBytes: number;
  readonly latitude?: number | null;
  readonly longitude?: number | null;
  readonly capturedAt: string;
  readonly createdAt: string;
  readonly expiresAt?: string | null;
  readonly url?: string;
}

/**
 * Severidad de un incumplimiento (enum de base de datos)
 */
export type NonComplianceSeverity = 'baja' | 'media' | 'alta' | 'critica';

/**
 * Estado del incumplimiento (enum de base de datos)
 */
export type NonComplianceStatus =
  | 'detectado'
  | 'en_revision'
  | 'accion_requerida'
  | 'resuelto'
  | 'cerrado';

/**
 * Tipo o categoría de incumplimiento (columna type varchar(50))
 */
export type NonComplianceType =
  | 'plazo'
  | 'calidad'
  | 'seguridad'
  | 'materiales'
  | 'otro';

/**
 * Registro de Incumplimiento formal (tabla `non_compliances`).
 */
export interface NonCompliance {
  readonly id: string;
  readonly tenantId: string;
  readonly projectId: string;
  readonly assignmentId: string;
  readonly responsibleUserId: string;
  readonly responsibleUserName?: string;
  readonly reportedBy: string;
  readonly reportedByName?: string;
  readonly title: string;
  readonly description: string;
  readonly type: NonComplianceType;
  readonly severity: NonComplianceSeverity;
  readonly status: NonComplianceStatus;
  readonly detectedAt: string;
  readonly dueDate?: string | null;
  readonly correctiveAction?: string | null;
  readonly resolvedAt?: string | null;
  readonly closedAt?: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

/**
 * Historial de eventos del incumplimiento (tabla `non_compliance_history`).
 */
export interface NonComplianceHistoryItem {
  readonly id: string;
  readonly tenantId: string;
  readonly nonComplianceId: string;
  readonly actorMembershipId: string;
  readonly actorName?: string;
  readonly eventType: string;
  readonly previousStatus?: string | null;
  readonly newStatus?: string | null;
  readonly comment?: string | null;
  readonly metadata?: Record<string, unknown> | null;
  readonly createdAt: string;
}

/**
 * Trazabilidad de cambios de estado de una asignación (tabla `assignment_status_history`).
 */
export interface AssignmentStatusHistoryItem {
  readonly id: string;
  readonly tenantId: string;
  readonly assignmentId: string;
  readonly changedBy: string;
  readonly changedByName: string;
  readonly previousStatus?: AssignmentStatus | null;
  readonly newStatus: AssignmentStatus;
  readonly note?: string | null;
  readonly createdAt: string;
}

/**
 * Adjunto asociado a un reporte de novedad (tabla `feedback_attachments`).
 */
export interface AssignmentFeedbackAttachment {
  readonly id: string;
  readonly fileName: string;
  readonly fileSizeBytes?: number;
  readonly mimeType?: string;
  readonly url?: string;
}

/**
 * Respuesta anidada en un hilo de novedades.
 */
export interface AssignmentFeedbackReply {
  readonly id: string;
  readonly authorName: string;
  readonly authorRole?: string;
  readonly comment: string;
  readonly createdAt: string;
}

/**
 * Comentario / Observación / Novedad de los participantes (tabla `feedback`).
 */
export interface AssignmentFeedback {
  readonly id: string;
  readonly tenantId: string;
  readonly projectId: string;
  readonly assignmentId: string;
  readonly createdBy: string;
  readonly authorName: string;
  readonly authorRole?: string;
  readonly rating?: number | null;
  readonly satisfactionLevel?: string | null;
  readonly comment: string;
  readonly observations?: string | null;
  readonly category?: 'novedad' | 'materiales' | 'acceso' | 'comentario';
  readonly attachments?: readonly AssignmentFeedbackAttachment[];
  readonly replies?: readonly AssignmentFeedbackReply[];
  readonly createdAt: string;
  readonly updatedAt?: string;
}

export interface AddFeedbackReplyDto {
  readonly assignmentId: string;
  readonly feedbackId: string;
  readonly comment: string;
}

/**
 * Definición de tarea recurrente (tabla `tasks`).
 */
export type RecurrentFrequency = 'daily' | 'weekly' | 'monthly';

export type RecurrentTaskStatus = 'active' | 'inactive' | 'pending_config';

export interface RecurrentTask {
  readonly id: string;
  readonly tenantId: string;
  readonly projectId: string;
  readonly projectName: string;
  readonly areaId: string;
  readonly areaName: string;
  readonly defaultEmployee: string;
  readonly defaultEmployeeName: string;
  readonly title: string;
  readonly description: string;
  readonly estimatedMinutes: number;
  readonly isActive?: boolean;
  readonly isTemplate?: boolean;
  readonly periodicity: {
    readonly frequency: RecurrentFrequency;
    readonly label: string;
    readonly daysOfWeek?: readonly number[];
    readonly dayOfMonth?: number;
  };
  readonly icon?: string;
  readonly lastGeneratedAt?: string;
  readonly updatedAt?: string;
}

export interface CreateRecurrentTaskDto {
  readonly projectId: string;
  readonly areaId: string;
  readonly defaultEmployee: string;
  readonly title: string;
  readonly description?: string;
  readonly estimatedMinutes: number;
  readonly frequency: RecurrentFrequency;
  readonly daysOfWeek?: readonly number[];
  readonly dayOfMonth?: number;
  readonly isActive?: boolean;
  readonly isTemplate?: boolean;
}

export type UpdateRecurrentTaskDto = Partial<CreateRecurrentTaskDto>;

/**
 * Entidad de base de datos que refleja la tabla `assignments`.
 */
export interface AssignmentEntity {
  readonly id: string;
  readonly tenantId: string;
  readonly projectId: string;
  readonly areaId: string | null;
  readonly collaboratorId: string;
  readonly createdBy: string;
  readonly title: string;
  readonly description?: string | null;
  readonly status: AssignmentStatus;
  readonly estimatedMinutes?: number | null;
  readonly scheduledAt?: string | null;
  readonly startedAt?: string | null;
  readonly completedAt?: string | null;
  readonly taskId?: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

/**
 * Modelo de presentación enriquecido para vistas Desktop y Mobile.
 */
export interface AssignmentItem extends AssignmentEntity {
  /** Código visible de la asignación (ej. A-204) */
  readonly code: string;
  /** Nombre del proyecto asociado */
  readonly projectName: string;
  /** Código del proyecto asociado (ej. P-1042) */
  readonly projectCode: string;
  /** Nombre del área principal */
  readonly areaName?: string;
  /** Nombre de la subárea */
  readonly subareaName?: string;
  /** Nombre del colaborador asignado */
  readonly collaboratorName: string;
  /** Rol o cargo del colaborador */
  readonly collaboratorRole?: string;
  /** Nivel de prioridad */
  readonly priority: AssignmentPriority;
  /** Fecha de vencimiento legible (ej. 30 oct 2026) */
  readonly dueDate: string;
  /** Fecha de vencimiento en formato ISO (YYYY-MM-DD) */
  readonly dueDateIso: string;
  /** Fecha de inicio en formato ISO (YYYY-MM-DD) */
  readonly startDateIso?: string;
  /** Porcentaje de avance (0 a 100) */
  readonly progress: number;
  /** Lista de tareas asociadas */
  readonly tasks: readonly AssignmentTask[];
  /** Evidencias fotográficas adjuntas (máx. 5) */
  readonly evidences: readonly AssignmentEvidence[];
  /** Indicador de si tiene algún incumplimiento activo */
  readonly hasNonCompliance?: boolean;
  /** Incumplimientos formalmente registrados */
  readonly nonCompliances?: readonly NonCompliance[];
  /** Historial cronológico de cambios de estado (tabla assignment_status_history) */
  readonly statusHistory?: readonly AssignmentStatusHistoryItem[];
  /** Comentarios y novedades de participantes (tabla feedback) */
  readonly feedbacks?: readonly AssignmentFeedback[];
}

/**
 * Filtros de búsqueda y segmentación del listado.
 */
export interface AssignmentFilters {
  readonly search: string;
  readonly projectId: string;
  readonly areaId: string;
  readonly subareaId: string;
  readonly collaboratorId: string;
  readonly status: string;
  readonly period: string;
  readonly onlyNonCompliant?: boolean;
}

/**
 * Métricas consolidadas (KPIs) del encabezado.
 */
export interface AssignmentKPIs {
  readonly total: number;
  readonly inProgress: number;
  readonly inProgressPercentage: number;
  readonly completed: number;
  readonly completedPercentage: number;
  readonly pending: number;
  readonly overdue: number;
  readonly projectsCount: number;
  readonly requiringAttentionCount: number;
  readonly withNonCompliance: number;
}

/**
 * Datos requeridos para crear una nueva asignación.
 */
export interface CreateAssignmentDto {
  readonly projectId: string;
  readonly areaId?: string | null;
  readonly subareaId?: string | null;
  readonly collaboratorId: string;
  readonly title: string;
  readonly description?: string;
  readonly priority: AssignmentPriority;
  readonly startDateIso?: string;
  readonly dueDateIso: string;
  readonly estimatedMinutes?: number;
  readonly scheduledAt?: string;
  readonly initialTasks?: readonly string[];
}

/**
 * Datos para actualizar una asignación existente.
 */
export interface UpdateAssignmentDto {
  readonly title?: string;
  readonly description?: string;
  readonly projectId?: string;
  readonly areaId?: string | null;
  readonly subareaId?: string | null;
  readonly collaboratorId?: string;
  readonly priority?: AssignmentPriority;
  readonly status?: AssignmentStatus;
  readonly progress?: number;
  readonly startDateIso?: string;
  readonly dueDateIso?: string;
  readonly estimatedMinutes?: number;
  readonly startedAt?: string | null;
  readonly completedAt?: string | null;
}

/**
 * DTO para agregar una evidencia fotográfica a la asignación.
 */
export interface AddEvidenceDto {
  readonly assignmentId: string;
  readonly fileName: string;
  readonly mimeType: string;
  readonly fileSizeBytes: number;
  readonly url?: string;
  readonly latitude?: number | null;
  readonly longitude?: number | null;
}

/**
 * DTO para agregar una tarea a la asignación.
 */
export interface AddTaskDto {
  readonly assignmentId: string;
  readonly title: string;
  readonly description?: string;
  readonly estimatedMinutes?: number;
}

/**
 * DTO para registrar un incumplimiento.
 */
export interface CreateNonComplianceDto {
  readonly assignmentId: string;
  readonly title: string;
  readonly description: string;
  readonly type: NonComplianceType;
  readonly severity: NonComplianceSeverity;
  readonly correctiveAction?: string;
  readonly dueDate?: string;
}

/**
 * DTO para reabrir una asignación.
 */
export interface ReopenAssignmentDto {
  readonly assignmentId: string;
  readonly reason: string;
  readonly newDueDateIso: string;
  readonly newEstimatedMinutes?: number;
}

/**
 * DTO para agregar un comentario / feedback.
 */
export interface AddFeedbackDto {
  readonly assignmentId: string;
  readonly comment: string;
  readonly category?: 'novedad' | 'materiales' | 'acceso' | 'comentario';
}
