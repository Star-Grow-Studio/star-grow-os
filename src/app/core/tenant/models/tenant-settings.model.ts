/** Preferencias regionales y de formato del tenant. */
export interface TenantSettings {
  readonly locale: string;
  readonly timezone: string;
  readonly dateFormat: string;
  readonly currency: string;
}

/**
 * Valores neutros de la plataforma.
 * Sirven como suelo cuando la API no envía una preferencia concreta; no son
 * valores de ningún tenant real.
 */
export const DEFAULT_TENANT_SETTINGS: TenantSettings = {
  locale: 'es',
  timezone: 'UTC',
  dateFormat: 'yyyy-MM-dd',
  currency: 'USD',
};
