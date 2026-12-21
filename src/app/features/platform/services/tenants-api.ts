import type { Observable } from 'rxjs';

import type {
  AvailabilityCheck,
  TenantDraft,
  TenantSummary,
} from '../models/tenant-summary.model';

/** Acciones de ciclo de vida soportadas para un tenant desde plataforma. */
export type TenantStatusAction = 'suspend' | 'reactivate' | 'cancel' | 'unarchive';

/**
 * Puerto de acceso a las empresas de la plataforma.
 *
 * Vive en la propia feature (no en `core`) porque sólo el área de plataforma lo
 * consume; la elección de implementación se hace en
 * `tenants-api.providers.ts` según el entorno.
 *
 * Contratos de `api-stos`:
 * - `GET  /platform/tenants`
 * - `GET  /platform/tenants/availability?subdomain=…`
 * - `GET  /platform/tenants/:idOrSlug`
 * - `POST /platform/tenants`
 * - `PUT  /platform/tenants/:idOrSlug`
 * - `POST /platform/tenants/:idOrSlug/suspend | reactivate | cancel`
 * - `GET  /platform/tenants/:idOrSlug/quick-comments`
 * - `PUT  /platform/tenants/:idOrSlug/quick-comments`
 */
export abstract class TenantsApi {
  abstract list(): Observable<readonly TenantSummary[]>;
  abstract get(slug: string): Observable<TenantSummary | null>;
  abstract create(draft: TenantDraft): Observable<TenantSummary>;
  abstract update(slug: string, draft: TenantDraft): Observable<TenantSummary>;
  abstract changeStatus(
    slug: string,
    action: TenantStatusAction,
    reason?: string,
  ): Observable<TenantSummary>;
  abstract checkSubdomainAvailability(subdomain: string): Observable<AvailabilityCheck>;
  /** Comentarios rápidos de cierre configurados para la empresa. */
  abstract getQuickComments(slug: string): Observable<readonly string[]>;
  abstract updateQuickComments(slug: string, comments: readonly string[]): Observable<readonly string[]>;
}
