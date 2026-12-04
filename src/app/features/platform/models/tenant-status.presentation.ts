import type { TenantStatus } from '@core/tenant/models/tenant.model';
import type { BadgeVariant } from '@shared/components/badge/badge.component';
import type { IconName } from '@shared/components/icon/icon-registry';

/** Presentación de un estado de empresa. */
export interface TenantStatusPresentation {
  readonly label: string;
  readonly tone: BadgeVariant;
  readonly icon: IconName;
  readonly hint: string;
}

/**
 * Traducción de estado → etiqueta, tono e icono.
 * El estado nunca se comunica sólo con color: siempre lleva texto e icono.
 */
export const TENANT_STATUS_PRESENTATION: Readonly<Record<TenantStatus, TenantStatusPresentation>> =
  {
    active: {
      label: 'Activo',
      tone: 'success',
      icon: 'check-circle',
      hint: 'Operando con normalidad',
    },
    trial: {
      label: 'En prueba',
      tone: 'warning',
      icon: 'clock',
      hint: 'Periodo de evaluación en curso',
    },
    suspended: {
      label: 'Suspendido',
      tone: 'danger',
      icon: 'alert',
      hint: 'Acceso bloqueado temporalmente',
    },
    archived: {
      label: 'Archivado',
      tone: 'neutral',
      icon: 'lock',
      hint: 'Empresa dada de baja de la operación',
    },
  };

/** Presentación de un estado. */
export function statusPresentation(status: TenantStatus): TenantStatusPresentation {
  return TENANT_STATUS_PRESENTATION[status];
}

/** Filtro de la lista de empresas. */
export type TenantStatusFilter = 'all' | TenantStatus;

/** Filtros disponibles en la lista. */
export const TENANT_STATUS_FILTERS: readonly { readonly value: TenantStatusFilter; readonly label: string }[] =
  [
    { value: 'all', label: 'Todas' },
    { value: 'active', label: 'Activas' },
    { value: 'trial', label: 'En prueba' },
    { value: 'suspended', label: 'Suspendidas' },
    { value: 'archived', label: 'Archivadas' },
  ];

/** Type guard del filtro recibido desde el grupo segmentado. */
export function isTenantStatusFilter(value: string): value is TenantStatusFilter {
  return TENANT_STATUS_FILTERS.some((filter) => filter.value === value);
}
