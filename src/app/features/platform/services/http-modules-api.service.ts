import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { AppConfigService } from '@core/config/services/app-config.service';
import { API_ROUTES } from '@core/http/api-routes';

import type { PlatformModuleCatalogItem } from '../models/platform-module.model';
import { ModulesApi } from './modules-api';

/**
 * Implementación HTTP del catálogo de módulos contra `api-stos` (`/api/platform/modules`).
 */
@Injectable()
export class HttpModulesApi extends ModulesApi {
  private readonly http = inject(HttpClient);
  private readonly config = inject(AppConfigService);

  override listCatalog(): Observable<readonly PlatformModuleCatalogItem[]> {
    return this.http.get<readonly PlatformModuleCatalogItem[]>(
      this.config.apiUrlFor(API_ROUTES.platform.modulesCatalog),
    );
  }

  override setModulePlans(
    code: string,
    planIds: readonly string[],
    confirmRemoval?: boolean,
  ): Observable<PlatformModuleCatalogItem> {
    return this.http.put<PlatformModuleCatalogItem>(
      this.config.apiUrlFor(API_ROUTES.platform.modulePlans(code)),
      {
        planIds,
        ...(confirmRemoval ? { confirmRemoval: true } : {}),
      },
    );
  }
}
