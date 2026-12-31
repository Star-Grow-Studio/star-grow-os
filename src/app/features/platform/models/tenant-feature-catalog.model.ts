import type { TenantFeatureKey } from '@core/tenant/models/tenant-features.model';
import type { IconName } from '@shared/components/icon/icon-registry';

import { planById, type TenantPlanId } from './tenant-plan.model';

/** Definición visual y comercial de un módulo contratable. */
export interface TenantFeatureDefinition {
  readonly key: TenantFeatureKey;
  readonly label: string;
  readonly description: string;
  readonly icon: IconName;
  /** Plan mínimo que incluye el módulo. */
  readonly minimumPlan: TenantPlanId;
}

/**
 * Catálogo de módulos de la plataforma.
 *
 * Es la fuente única para: selector de funcionalidades del asistente, resumen
 * del tenant y navegación interna del área de empresa.
 */
export const TENANT_FEATURE_CATALOG: readonly TenantFeatureDefinition[] = [
  {
    key: 'projects',
    label: 'Proyectos',
    description: 'Planifica proyectos, áreas de trabajo y fechas de entrega.',
    icon: 'folder',
    minimumPlan: 'basic',
  },
  {
    key: 'assignments',
    label: 'Asignaciones',
    description: 'Distribuye el trabajo por usuario con prioridades claras.',
    icon: 'clipboard',
    minimumPlan: 'basic',
  },
  {
    key: 'evidence',
    label: 'Evidencias',
    description: 'Adjunta fotos y documentos como prueba del avance en campo.',
    icon: 'image',
    minimumPlan: 'basic',
  },
  {
    key: 'employees',
    label: 'Usuarios y permisos',
    description: 'Gestiona perfiles, equipos y disponibilidad de las personas.',
    icon: 'users',
    minimumPlan: 'professional',
  },
  {
    key: 'reports',
    label: 'Informes',
    description: 'Tableros de avance y exportación para tus clientes.',
    icon: 'chart',
    minimumPlan: 'professional',
  },
  {
    key: 'feedback',
    label: 'Retroalimentación',
    description: 'Cierra el ciclo con comentarios sobre el trabajo entregado.',
    icon: 'message',
    minimumPlan: 'professional',
  },
  {
    key: 'analytics',
    label: 'Analítica',
    description: 'Indicadores avanzados de productividad y tendencias.',
    icon: 'sparkles',
    minimumPlan: 'enterprise',
  },
];

/** Definición de un módulo del catálogo. */
export function featureDefinition(key: TenantFeatureKey): TenantFeatureDefinition {
  const definition = TENANT_FEATURE_CATALOG.find((candidate) => candidate.key === key);

  if (!definition) {
    throw new Error(`Módulo desconocido: ${key}`);
  }

  return definition;
}

/** Indica si el plan incluye el módulo. */
export function isFeatureIncludedInPlan(key: TenantFeatureKey, plan: TenantPlanId): boolean {
  return planById(plan).includedFeatures.includes(key);
}

/** Texto de disponibilidad mostrado en la tarjeta de un módulo. */
export function featureAvailabilityLabel(key: TenantFeatureKey): string {
  return `Incluido en ${planById(featureDefinition(key).minimumPlan).name}`;
}
