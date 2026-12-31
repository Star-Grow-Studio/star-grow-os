import { Injectable, computed, inject } from '@angular/core';

import { PermissionService } from '@core/permissions/services/permission.service';
import { TenantService } from '@core/tenant/services/tenant.service';
import type { NavItem } from '@shared/models/navigation.model';

import type { TenantNavEntry } from './tenant-navigation.model';
import { TENANT_NAVIGATION } from './tenant.navigation';

/**
 * Construye la navegación del área de tenant: lo que permiten los grupos de la
 * persona, dentro de los módulos que la empresa tiene contratados.
 */
@Injectable()
export class TenantNavigationService {
  private readonly permissionService = inject(PermissionService);
  private readonly tenantService = inject(TenantService);

  /** Ítems visibles para el usuario y el tenant activos. */
  readonly items = computed<readonly NavItem[]>(() => this.visible(TENANT_NAVIGATION));

  private visible(entries: readonly TenantNavEntry[]): readonly NavItem[] {
    return entries
      .filter((entry) => this.isVisible(entry))
      .map((entry) => {
        const children = this.visible(entry.children ?? []);
        // Con una sola subsección basta el ítem principal.
        return { ...entry, children: children.length > 1 ? children : undefined };
      });
  }

  private isVisible({ feature, permissions }: TenantNavEntry): boolean {
    return (
      (!feature || this.tenantService.isFeatureEnabled(feature)) &&
      (!permissions || this.permissionService.hasAnyPermission(permissions))
    );
  }
}
