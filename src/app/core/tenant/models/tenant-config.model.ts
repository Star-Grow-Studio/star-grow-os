import type { TenantBranding } from '@core/tenant/models/tenant-branding.model';
import type { TenantFeatures } from '@core/tenant/models/tenant-features.model';
import type { TenantSettings } from '@core/tenant/models/tenant-settings.model';
import type { Tenant } from '@core/tenant/models/tenant.model';

/**
 * Configuración completa del tenant.
 *
 * Es el contrato entre la API y la aplicación: identidad + branding + módulos
 * habilitados + preferencias regionales.
 */
export interface TenantConfig {
  readonly tenant: Tenant;
  readonly branding: TenantBranding;
  readonly features: TenantFeatures;
  readonly settings: TenantSettings;
}
