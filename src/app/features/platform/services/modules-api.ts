import type { Observable } from 'rxjs';

import type { PlatformModuleCatalogItem } from '../models/platform-module.model';

/**
 * Puerto de consulta y asignación por plan del catálogo de módulos (`/platform/modules`).
 */
export abstract class ModulesApi {
  abstract listCatalog(): Observable<readonly PlatformModuleCatalogItem[]>;
  abstract setModulePlans(
    code: string,
    planIds: readonly string[],
    confirmRemoval?: boolean,
  ): Observable<PlatformModuleCatalogItem>;
}
