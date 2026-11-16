import { Injectable, computed, inject } from '@angular/core';

import { PermissionService } from '@core/permissions/services/permission.service';
import { UserRole } from '@core/permissions/models/role.model';
import { TenantService } from '@core/tenant/services/tenant.service';
import type { NavItem } from '@shared/models/navigation.model';

import { ADMIN_NAVIGATION } from './admin/admin.navigation';
import { EMPLOYEE_NAVIGATION } from './employee/employee.navigation';
import { OWNER_NAVIGATION } from './owner/owner.navigation';
import type { TenantNavEntry } from './tenant-navigation.model';

/** Navegación por defecto cuando el usuario todavía no tiene rol asignado. */
const FALLBACK_ROLE = UserRole.EMPLOYEE;

/** Navegación base de cada rol. */
const NAVIGATION_BY_ROLE: Readonly<Record<UserRole, readonly TenantNavEntry[]>> = {
  [UserRole.PLATFORM_ADMIN]: ADMIN_NAVIGATION,
  [UserRole.TENANT_ADMIN]: ADMIN_NAVIGATION,
  [UserRole.OWNER]: OWNER_NAVIGATION,
  [UserRole.EMPLOYEE]: EMPLOYEE_NAVIGATION,
};

/**
 * Construye la navegación del área de tenant.
 *
 * Combina dos fuentes: el rol del usuario (qué secciones le corresponden) y la
 * configuración del tenant (qué módulos tiene contratados). También filtra
 * subsecciones anidadas por rol y permisos para garantizar segregación estricta.
 */
@Injectable()
export class TenantNavigationService {
  private readonly permissionService = inject(PermissionService);
  private readonly tenantService = inject(TenantService);

  /** Ítems visibles para el usuario y el tenant activos. */
  readonly items = computed<readonly NavItem[]>(() => {
    const role = this.permissionService.primaryRole() ?? FALLBACK_ROLE;

    return NAVIGATION_BY_ROLE[role]
      .filter((entry) => this.isVisible(entry))
      .map((entry) => this.filterChildren(entry));
  });

  private filterChildren(entry: TenantNavEntry): NavItem {
    if (!entry.children || entry.children.length === 0) {
      return entry;
    }

    const visibleChildren = entry.children
      .filter((child) => this.isVisible(child))
      .map((child) => this.filterChildren(child));

    return {
      ...entry,
      children: visibleChildren.length > 0 ? visibleChildren : undefined,
    };
  }

  private isVisible(entry: TenantNavEntry): boolean {
    if (entry.roles && !this.hasAnyRole(entry.roles)) {
      return false;
    }

    if (entry.feature && !this.tenantService.isFeatureEnabled(entry.feature)) {
      return false;
    }

    if (entry.permissions && !this.permissionService.hasAnyPermission(entry.permissions)) {
      return false;
    }

    return true;
  }

  private hasAnyRole(roles: readonly UserRole[]): boolean {
    if (typeof this.permissionService.hasAnyRole === 'function') {
      return this.permissionService.hasAnyRole(roles);
    }

    const currentRole = this.permissionService.primaryRole();
    return currentRole !== null && roles.includes(currentRole);
  }
}
