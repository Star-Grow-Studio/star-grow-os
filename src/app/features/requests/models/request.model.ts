import type { IconName } from '@shared/components/icon/icon-registry';
import type { BadgeVariant } from '@shared/components/badge/badge.component';

/**
 * Modelo de datos del módulo Novedades (Solicitudes y Reportes de Proyecto · `project_requests`).
 *
 * Fuente de verdad para el panel interno de colaboradores y el portal público de usuarios y reportantes.
 */

export type RequestStatus =
  | 'RECEIVED'
  | 'IN_REVIEW'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'WAITING_REQUESTER'
  | 'RESOLVED'
  | 'CLOSED'
  | 'REJECTED';

export type RequestCategory =
  | 'maintenance'
  | 'cleaning'
  | 'security'
  | 'admin'
  | 'complaint'
  | 'other';

export type RequestPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface RequestAttachment {
  readonly id: string;
  readonly name: string;
  readonly sizeBytes: number;
  readonly mimeType: string;
  readonly url: string;
  readonly uploadedAt?: string;
}

export type RequestActivityType =
  | 'public_response'
  | 'client_observation'
  | 'internal_note'
  | 'status_change'
  | 'assignment_change'
  | 'converted_to_assignment';

export interface RequestActivity {
  readonly id: string;
  readonly requestId: string;
  readonly type: RequestActivityType;
  readonly authorId: string;
  readonly authorName: string;
  readonly authorRole?: string;
  readonly content: string;
  readonly createdAt: string;
  readonly attachments?: readonly RequestAttachment[];
  /** Observación del solicitante a la que responde; solo en el portal. */
  readonly replyTo?: string | null;
  readonly metadata?: {
    readonly previousStatus?: RequestStatus;
    readonly newStatus?: RequestStatus;
    readonly assignedToId?: string;
    readonly assignedToName?: string;
    readonly assignmentId?: string;
    readonly assignmentCode?: string;
    readonly rejectionReason?: string;
    readonly resolutionNote?: string;
  };
}

export interface RequestItem {
  readonly id: string;
  /** Lo que el usuario puede hacer con ella. */
  readonly actions?: readonly string[];
  readonly radicado: string;
  readonly tenantId: string;
  readonly projectId: string;
  readonly projectName: string;
  readonly requesterName: string;
  readonly requesterEmail?: string;
  readonly requesterPhone?: string;
  readonly spaceLocation: string;
  readonly category: RequestCategory;
  readonly categoryLabel: string;
  readonly description: string;
  readonly status: RequestStatus;
  readonly priority: RequestPriority;
  readonly assignedEmployeeId?: string;
  readonly assignedEmployeeName?: string;
  readonly attachments: readonly RequestAttachment[];
  readonly activities: readonly RequestActivity[];
  readonly rejectionReason?: string;
  readonly resolutionDescription?: string;
  readonly associatedAssignmentId?: string;
  readonly associatedAssignmentCode?: string;
  readonly privateTrackingToken: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly resolvedAt?: string;
  readonly closedAt?: string;
}

/** Avance, en cifras, del trabajo que atiende la solicitud. */
export interface RequestProgress {
  readonly status: 'pending' | 'in_progress' | 'stand_by' | 'completed';
  readonly percent: number;
  readonly completedTasks: number;
  readonly totalTasks: number;
  readonly startedAt: string | null;
  readonly updatedAt: string;
}

/** Límites de las fotos que envía el solicitante; los mismos que aplica la API. */
export const PHOTO_RULES = {
  maxFiles: 3,
  maxBytes: 5 * 1024 * 1024,
  types: ['image/jpeg', 'image/png', 'image/webp'],
  message: 'Puedes adjuntar hasta 3 fotos JPG, PNG o WEBP de máximo 5 MB cada una.',
} as const;

export function arePhotosValid(files: readonly File[]): boolean {
  return (
    files.length <= PHOTO_RULES.maxFiles &&
    files.every((f) => (PHOTO_RULES.types as readonly string[]).includes(f.type) && f.size <= PHOTO_RULES.maxBytes)
  );
}

/** Configuración de categoría disponible en el portal del proyecto. */
export interface PortalCategoryConfig {
  readonly id: RequestCategory;
  readonly label: string;
  readonly description: string;
  readonly isEnabled: boolean;
  readonly order: number;
}

/** Configuración del portal público de solicitudes por proyecto. */
export interface ProjectPortalConfig {
  /** El usuario puede cambiarlo. */
  readonly configurable?: boolean;
  readonly projectId: string;
  readonly projectName: string;
  /** Empresa dueña del portal: decide su marca. */
  readonly tenantSlug?: string;
  readonly slug: string;
  readonly isEnabled: boolean;
  readonly isReceptionEnabled: boolean;
  readonly welcomeTitle?: string;
  readonly welcomeDescription?: string;
  readonly categories: readonly PortalCategoryConfig[];
  readonly updatedAt: string;
}

export type ContactLookupType = 'email' | 'phone';

export interface VerificationCodeResponse {
  readonly success: boolean;
  readonly message: string;
  readonly simulatedCode?: string;
  readonly expiresAt?: string;
  readonly remainingAttempts?: number;
}

export interface PublicRequestSummary {
  readonly id: string;
  readonly radicado: string;
  readonly projectId: string;
  readonly projectName: string;
  readonly category: RequestCategory;
  readonly categoryLabel: string;
  readonly description: string;
  readonly spaceLocation: string;
  readonly status: RequestStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly resolvedAt?: string;
  readonly resolutionDescription?: string;
  readonly privateTrackingToken: string;
  readonly publicRepliesCount: number;
  readonly latestPublicReply?: string;
}

/** DTOs para operaciones internas y públicas */

export interface CreatePublicRequestDto {
  readonly requesterName: string;
  readonly requesterEmail?: string;
  readonly requesterPhone?: string;
  readonly spaceLocation: string;
  readonly category: RequestCategory;
  readonly description: string;
  readonly attachments?: readonly {
    readonly name: string;
    readonly sizeBytes: number;
    readonly mimeType: string;
    readonly url: string;
  }[];
}

export interface AddActivityDto {
  readonly type: 'public_response' | 'internal_note';
  readonly content: string;
  readonly attachments?: readonly RequestAttachment[];
}

export interface ChangeStatusDto {
  readonly newStatus: RequestStatus;
  readonly comment?: string;
  readonly rejectionReason?: string;
  readonly resolutionNote?: string;
}

export interface AssignEmployeeDto {
  readonly employeeId: string;
  readonly employeeName: string;
}

export interface ConvertToAssignmentDto {
  readonly areaId?: string;
  readonly collaboratorId: string;
  readonly title: string;
  readonly dueDate: string;
  readonly description?: string;
  readonly estimatedMinutes?: number;
}

export interface RequestFilters {
  readonly search?: string;
  readonly projectId?: string;
  readonly status?: RequestStatus | 'all';
  readonly category?: RequestCategory | 'all';
  readonly assignedEmployeeId?: string | 'all';
  readonly priority?: RequestPriority | 'all';
}

export interface RequestKpis {
  readonly total: number;
  readonly pendingValidation: number;
  readonly inProgress: number;
  readonly waitingRequester: number;
  readonly resolved: number;
  readonly closed: number;
  readonly rejected: number;
}

/** Metadatos semánticos para visualización de estados */
export interface StatusMetadata {
  readonly label: string;
  readonly badgeVariant: BadgeVariant;
  readonly icon: IconName;
  readonly description: string;
}

export const REQUEST_STATUS_MAP: Readonly<Record<RequestStatus, StatusMetadata>> = {
  RECEIVED: {
    label: 'Recibida',
    badgeVariant: 'info',
    icon: 'bell',
    description: 'Solicitud radicada pendiente de validación inicial.',
  },
  IN_REVIEW: {
    label: 'En revisión',
    badgeVariant: 'primary',
    icon: 'eye',
    description: 'Bajo evaluación del equipo operativo del proyecto.',
  },
  ASSIGNED: {
    label: 'Asignada',
    badgeVariant: 'neutral',
    icon: 'user',
    description: 'Asignada a un usuario técnico para su gestión.',
  },
  IN_PROGRESS: {
    label: 'En progreso',
    badgeVariant: 'warning',
    icon: 'clock',
    description: 'Trabajos o gestión operativa en curso.',
  },
  WAITING_REQUESTER: {
    label: 'Esperando al solicitante',
    badgeVariant: 'warning',
    icon: 'alert-circle',
    description: 'Se ha requerido información adicional al reportante.',
  },
  RESOLVED: {
    label: 'Resuelta',
    badgeVariant: 'success',
    icon: 'check-circle',
    description: 'Atención completada con solución registrada.',
  },
  CLOSED: {
    label: 'Cerrada',
    badgeVariant: 'neutral',
    icon: 'check',
    description: 'Caso cerrado formalmente y archivado.',
  },
  REJECTED: {
    label: 'Rechazada',
    badgeVariant: 'danger',
    icon: 'x',
    description: 'Solicitud no procedente o desestimada con justificación.',
  },
};

export const REQUEST_CATEGORY_LABELS: Readonly<Record<RequestCategory, string>> = {
  maintenance: 'Mantenimiento y reparaciones',
  cleaning: 'Aseo y servicios generales',
  security: 'Seguridad y accesos',
  admin: 'Solicitud administrativa',
  complaint: 'Queja o reclamo',
  other: 'Otro requerimiento',
};

export const REQUEST_PRIORITY_LABELS: Readonly<Record<RequestPriority, { label: string; variant: 'neutral' | 'info' | 'warning' | 'danger' }>> = {
  low: { label: 'Baja', variant: 'neutral' },
  medium: { label: 'Media', variant: 'info' },
  high: { label: 'Alta', variant: 'warning' },
  urgent: { label: 'Urgente', variant: 'danger' },
};
