/** Ciclo de vida de un tenant dentro de la plataforma. */
export type TenantStatus = 'active' | 'trial' | 'suspended' | 'archived';

/**
 * Tenant (empresa cliente) dentro de Star Grow OS.
 *
 * Modelo deliberadamente pequeño y extensible: cualquier dato adicional de la
 * empresa se añade aquí sin afectar al resto de la arquitectura.
 */
export interface Tenant {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly legalName?: string;
  readonly status: TenantStatus;
  /** Locale por defecto del tenant (BCP 47). */
  readonly locale: string;
  /** Zona horaria IANA del tenant. */
  readonly timezone: string;
  /** Dominio principal (informativo: la resolución se hace por host). */
  readonly domain?: string;
}
