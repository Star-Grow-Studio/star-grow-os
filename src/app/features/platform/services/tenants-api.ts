import type { Observable } from 'rxjs';

import type {
  AvailabilityCheck,
  TenantDraft,
  TenantSummary,
} from '../models/tenant-summary.model';

/**
 * Puerto de acceso a las empresas de la plataforma.
 *
 * Vive en la propia feature (no en `core`) porque sólo el área de plataforma lo
 * consume; la elección de implementación se hace en
 * `tenants-api.providers.ts` según el entorno.
 *
 * Contrato previsto en la API NestJS:
 * - `GET    /platform/tenants`
 * - `GET    /platform/tenants/:slug`
 * - `POST   /platform/tenants`
 * - `PUT    /platform/tenants/:slug`
 * - `GET    /platform/tenants/availability?subdomain=…`
 */
export abstract class TenantsApi {
  abstract list(): Observable<readonly TenantSummary[]>;
  abstract get(slug: string): Observable<TenantSummary | null>;
  abstract create(draft: TenantDraft): Observable<TenantSummary>;
  abstract update(slug: string, draft: TenantDraft): Observable<TenantSummary>;
  abstract checkSubdomainAvailability(subdomain: string): Observable<AvailabilityCheck>;
}
