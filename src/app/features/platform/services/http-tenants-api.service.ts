import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { AppConfigService } from '@core/config/services/app-config.service';
import { API_ROUTES } from '@core/http/api-routes';

import type {
  AvailabilityCheck,
  TenantDraft,
  TenantSummary,
} from '../models/tenant-summary.model';
import { TenantsApi } from './tenants-api';

/**
 * Implementación HTTP del puerto de empresas (API NestJS).
 *
 * Todas las rutas se construyen con `AppConfigService.apiUrlFor` y
 * `API_ROUTES`, así que ningún endpoint queda escrito a mano aquí.
 */
@Injectable()
export class HttpTenantsApi extends TenantsApi {
  private readonly http = inject(HttpClient);
  private readonly config = inject(AppConfigService);

  override list(): Observable<readonly TenantSummary[]> {
    return this.http.get<readonly TenantSummary[]>(
      this.config.apiUrlFor(API_ROUTES.platform.tenants),
    );
  }

  override get(slug: string): Observable<TenantSummary | null> {
    return this.http.get<TenantSummary | null>(
      this.config.apiUrlFor(API_ROUTES.platform.tenant(slug)),
    );
  }

  override create(draft: TenantDraft): Observable<TenantSummary> {
    return this.http.post<TenantSummary>(
      this.config.apiUrlFor(API_ROUTES.platform.tenants),
      draft,
    );
  }

  override update(slug: string, draft: TenantDraft): Observable<TenantSummary> {
    return this.http.put<TenantSummary>(
      this.config.apiUrlFor(API_ROUTES.platform.tenant(slug)),
      draft,
    );
  }

  override checkSubdomainAvailability(subdomain: string): Observable<AvailabilityCheck> {
    const params = new HttpParams().set('subdomain', subdomain);

    return this.http.get<AvailabilityCheck>(
      this.config.apiUrlFor(API_ROUTES.platform.tenantAvailability),
      { params },
    );
  }
}
