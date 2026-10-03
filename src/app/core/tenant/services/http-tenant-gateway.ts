import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { AppConfigService } from '@core/config/services/app-config.service';
import { API_ROUTES } from '@core/http/api-routes';
import type { TenantConfig } from '@core/tenant/models/tenant-config.model';
import type { TenantIdentifier } from '@core/tenant/models/tenant-identifier.model';
import { TenantGateway } from '@core/tenant/services/tenant-gateway';

/**
 * Implementación HTTP del puerto de configuración del tenant.
 *
 * Endpoint previsto en la API NestJS:
 * `GET /api/tenants/:slug/config` → `TenantConfig`.
 *
 * Nota: si el tenant no se puede resolver por slug, el backend puede exponer
 * `/tenants/current` usando la cabecera de tenant; se añadirá cuando exista.
 */
@Injectable()
export class HttpTenantGateway extends TenantGateway {
  private readonly http = inject(HttpClient);
  private readonly config = inject(AppConfigService);

  override loadConfig(identifier: TenantIdentifier): Observable<TenantConfig> {
    const slug = identifier.slug ?? this.config.value.tenant.defaultSlug;
    const url = this.config.apiUrlFor(API_ROUTES.tenants.config(slug));

    return this.http.get<TenantConfig>(url);
  }
}
