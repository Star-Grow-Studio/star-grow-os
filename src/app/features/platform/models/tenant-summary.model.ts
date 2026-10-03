import type { TenantBranding } from '@core/tenant/models/tenant-branding.model';
import type { TenantFeatures } from '@core/tenant/models/tenant-features.model';
import type { TenantSettings } from '@core/tenant/models/tenant-settings.model';
import type { TenantStatus } from '@core/tenant/models/tenant.model';
import type { SelectOption } from '@shared/components/select/select.component';

import type { TenantLimits, TenantPlanId } from './tenant-plan.model';

/**
 * Sufijo de la plataforma para los subdominios de los tenants.
 * Se moverá a `AppConfig` cuando exista el backend (por entorno).
 */
export const PLATFORM_DOMAIN = 'stargrowos.com';

/** Sector de actividad de la empresa. */
export type TenantSector =
  | 'servicios'
  | 'retail'
  | 'logistica'
  | 'construccion'
  | 'salud'
  | 'educacion'
  | 'tecnologia'
  | 'otro';

/** Sectores ofrecidos en el alta de empresas. */
export const TENANT_SECTOR_OPTIONS: readonly SelectOption[] = [
  { value: 'servicios', label: 'Servicios profesionales' },
  { value: 'retail', label: 'Retail y consumo' },
  { value: 'logistica', label: 'Logística y transporte' },
  { value: 'construccion', label: 'Construcción e infraestructura' },
  { value: 'salud', label: 'Salud' },
  { value: 'educacion', label: 'Educación' },
  { value: 'tecnologia', label: 'Tecnología' },
  { value: 'otro', label: 'Otro' },
];

/** Dominios de acceso de la empresa. */
export interface TenantDomain {
  /** Subdominio de la plataforma (`empresa.stargrowos.com`). */
  readonly subdomain: string;
  /** Dominio propio verificado (opcional). */
  readonly customDomain?: string;
}

/** Consumo actual de la empresa. */
export interface TenantUsage {
  readonly users: number;
  readonly projects: number;
  readonly storageGb: number;
}

/** Empresa tal como la gestiona el equipo de plataforma. */
export interface TenantSummary {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly legalName?: string;
  readonly contactEmail?: string;
  readonly sector: TenantSector;
  readonly status: TenantStatus;
  readonly plan: TenantPlanId;
  readonly domain: TenantDomain;
  readonly branding: TenantBranding;
  readonly features: TenantFeatures;
  readonly limits: TenantLimits;
  readonly settings: TenantSettings;
  readonly usage: TenantUsage;
  /** ISO 8601. */
  readonly createdAt: string;
}

/**
 * Datos editables de una empresa.
 * El alta y la edición comparten contrato: el asistente trabaja siempre sobre
 * este borrador.
 */
export interface TenantDraft {
  readonly name: string;
  readonly legalName: string;
  readonly contactEmail: string;
  readonly sector: TenantSector;
  readonly slug: string;
  readonly branding: TenantBranding;
  readonly plan: TenantPlanId;
  readonly features: TenantFeatures;
  readonly limits: TenantLimits;
  readonly settings: TenantSettings;
  readonly domain: TenantDomain;
}

/** Estado de una comprobación de disponibilidad. */
export type AvailabilityStatus = 'idle' | 'checking' | 'available' | 'taken';

/** Resultado de comprobar la disponibilidad de un subdominio o slug. */
export interface AvailabilityCheck {
  readonly status: AvailabilityStatus;
  /** Alternativa propuesta cuando el valor está ocupado. */
  readonly suggestion?: string;
}

/** Type guard del sector recibido desde un campo de selección. */
export function isTenantSector(value: string): value is TenantSector {
  return TENANT_SECTOR_OPTIONS.some((option) => option.value === value);
}
