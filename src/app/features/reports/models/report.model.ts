import type { BadgeVariant } from '@shared/components/badge/badge.component';
import type { IconName } from '@shared/components/icon/icon-registry';

/**
 * Tipos de informes soportados según la trazabilidad y flujo de control de proyectos.
 */
export type ReportType =
  | 'weekly_progress'
  | 'monthly_executive'
  | 'quality_audit'
  | 'evidence_summary';

/**
 * Estados de generación del informe.
 */
export type ReportStatus = 'ready' | 'generating' | 'error';

/**
 * Formato de exportación del reporte.
 */
export type ReportFormat = 'PDF' | 'EXCEL';

/**
 * Metadata visual para tipos de reporte.
 */
export interface ReportTypeMeta {
  readonly label: string;
  readonly icon: IconName;
  readonly badgeVariant: BadgeVariant;
  readonly description: string;
}

export const REPORT_TYPE_MAP: Record<ReportType, ReportTypeMeta> = {
  weekly_progress: {
    label: 'Avance Semanal del Proyecto',
    icon: 'calendar',
    badgeVariant: 'info',
    description: 'Consolidado semanal de frentes, asignaciones y evidencias.',
  },
  monthly_executive: {
    label: 'Ejecutivo Mensual',
    icon: 'chart',
    badgeVariant: 'primary',
    description: 'Resumen gerencial de indicadores y avance por proyecto y frente.',
  },
  quality_audit: {
    label: 'Auditoría y No Conformidades',
    icon: 'shield',
    badgeVariant: 'warning',
    description: 'Trazabilidad de hallazgos técnicos, acciones correctivas y resolución.',
  },
  evidence_summary: {
    label: 'Dossier de Evidencias',
    icon: 'camera',
    badgeVariant: 'success',
    description: 'Álbum técnico de respaldos fotográficos georreferenciados.',
  },
};

/**
 * Métricas consolidadas dentro del informe.
 */
export interface ReportSummaryMetrics {
  readonly assignmentsTotal: number;
  readonly assignmentsCompleted: number;
  readonly evidencesCaptured: number;
  readonly nonCompliancesOpen: number;
  readonly nonCompliancesResolved: number;
  readonly complianceRate: number; // Porcentaje 0 - 100
}

/**
 * Entidad Informe (derivada de tabla `reports` en BDD).
 */
export interface ReportItem {
  readonly id: string;
  readonly projectId: string | null;
  readonly projectName: string;
  readonly title: string;
  readonly type: ReportType;
  readonly periodStart: string;
  readonly periodEnd: string;
  readonly status: ReportStatus;
  readonly format: ReportFormat;
  readonly fileSizeBytes: number;
  readonly fileSizeFormatted: string;
  readonly createdBy: string;
  readonly authorName: string;
  readonly createdAt: string;
  readonly summaryMetrics: ReportSummaryMetrics;
  readonly downloadCount: number;
  /** Encabezado de la empresa con el que se generó. */
  readonly companyName: string;
  readonly header: string;
}

/**
 * Filtros para el listado de informes.
 */
export interface ReportFilters {
  readonly search: string;
  readonly projectId: string;
  readonly type: string;
  readonly status: string;
}

/**
 * DTO para solicitar la generación de un nuevo informe.
 */
export interface GenerateReportDto {
  readonly title: string;
  readonly type: ReportType;
  readonly projectId: string | null;
  readonly periodStart: string;
  readonly periodEnd: string;
  readonly format: ReportFormat;
}
