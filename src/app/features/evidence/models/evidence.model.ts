/**
 * Modelo de datos y tipos para el módulo de Evidencias Fotográficas de Obra.
 * Basado en las pantallas oficiales de Figma:
 * - 03.1 Evidencias · Biblioteca
 * - 03.2 Evidencias · Vista previa pendiente
 * - 03.3 Evidencias · Solicitar correcciones
 */

export type EvidenceStatus = 'pending' | 'approved' | 'rejected';

export type EvidenceViewMode = 'grid' | 'list';

export interface EvidenceComment {
  readonly id: string;
  readonly authorName: string;
  readonly authorInitials: string;
  readonly authorRole?: string;
  readonly content: string;
  readonly createdAt: string;
}

export interface EvidenceReviewDetails {
  readonly reviewedBy: string;
  readonly reviewedAt: string;
  readonly status: EvidenceStatus;
  readonly note?: string;
  readonly requestedChanges?: string;
  readonly deadline?: string;
}

export interface EvidenceItem {
  readonly id: string;
  readonly code: string;
  readonly title: string;
  readonly description: string;
  readonly status: EvidenceStatus;
  readonly imageUrl: string;
  readonly thumbnailUrl: string;
  readonly technicalPlanUrl?: string;
  /** Fotografías asociadas a la evidencia/asignación (soporta múltiples tomas) */
  readonly photos?: readonly string[];

  // Relaciones con Proyecto y Asignación
  readonly projectId: string;
  readonly projectName: string;
  readonly projectCode: string;
  readonly areaName: string;
  readonly subareaName?: string;

  readonly assignmentId: string;
  readonly assignmentCode: string;
  readonly assignmentTitle: string;

  // Metadatos de captura y autor
  readonly authorId: string;
  readonly authorName: string;
  readonly authorRole: string;
  readonly authorInitials: string;
  readonly authorAvatarUrl?: string;

  readonly capturedAt: string;
  readonly createdAt: string;
  readonly fileSizeBytes: number;
  readonly mimeType: string;

  // Geolocalización en sitio
  readonly latitude?: number;
  readonly longitude?: number;

  // Conversación y trazabilidad
  readonly comments: readonly EvidenceComment[];
  readonly review?: EvidenceReviewDetails;
}

export interface EvidenceFilters {
  readonly search: string;
  readonly projectId: string;
  readonly assignmentId: string;
  readonly collaboratorId: string;
  readonly status: string;
  readonly dateRange: string;
}

export interface EvidenceKPIs {
  readonly total: number;
  readonly pending: number;
  readonly approved: number;
  readonly rejected: number;
}

export interface CreateEvidenceDto {
  readonly title: string;
  readonly description: string;
  readonly projectId: string;
  readonly assignmentId: string;
  readonly file?: File;
  readonly imageDataUrl?: string;
  readonly latitude?: number;
  readonly longitude?: number;
}

export interface RequestCorrectionsDto {
  readonly evidenceId: string;
  readonly reason: string;
  readonly deadline?: string;
  readonly reviewerName?: string;
}

export interface ApproveEvidenceDto {
  readonly evidenceId: string;
  readonly note?: string;
  readonly reviewerName?: string;
}

export const EVIDENCE_STATUS_MAP: Readonly<
  Record<
    EvidenceStatus,
    {
      label: string;
      variant: 'warning' | 'success' | 'danger';
      badgeText: string;
      icon: 'clock' | 'check-circle' | 'alert-circle';
      description: string;
    }
  >
> = {
  pending: {
    label: 'Pendiente de revisión',
    variant: 'warning',
    badgeText: 'Pendiente',
    icon: 'clock',
    description: 'Evidencia capturada en obra a la espera de validación técnica.',
  },
  approved: {
    label: 'Aprobada formalmente',
    variant: 'success',
    badgeText: 'Aprobada',
    icon: 'check-circle',
    description: 'Evidencia revisada y validada conforme a especificaciones.',
  },
  rejected: {
    label: 'Con observaciones',
    variant: 'danger',
    badgeText: 'Con observaciones',
    icon: 'alert-circle',
    description: 'Requiere correcciones o nueva toma fotográfica por parte del colaborador.',
  },
};
