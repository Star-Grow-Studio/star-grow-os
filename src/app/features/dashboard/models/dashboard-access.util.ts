import type { Permission } from '@core/permissions/models/permission.model';
import type { TenantFeatureKey } from '@core/tenant/models/tenant-features.model';

/** Requisitos de visibilidad de un bloque del panel. */
export interface DashboardAccessRule {
  /** Módulo que debe estar contratado por el tenant. */
  readonly feature?: TenantFeatureKey;
  /** Permisos aceptados; basta con poseer uno. */
  readonly permissions?: readonly Permission[];
}

/** Estado de acceso del usuario y del tenant activos. */
export interface DashboardAccessContext {
  isFeatureEnabled(feature: TenantFeatureKey): boolean;
  hasAnyPermission(permissions: readonly Permission[]): boolean;
}

/**
 * Filtra los bloques que el usuario puede ver.
 *
 * Un bloque se oculta cuando su módulo no está contratado o cuando al usuario le
 * faltan permisos: el panel de un colaborador nunca muestra gestión de
 * colaboradores, y el de una empresa sin informes no ofrece ese acceso.
 */
export function filterAccessible<T extends DashboardAccessRule>(
  entries: readonly T[],
  access: DashboardAccessContext,
): readonly T[] {
  return entries.filter((entry) => {
    if (entry.feature && !access.isFeatureEnabled(entry.feature)) {
      return false;
    }

    if (entry.permissions && !access.hasAnyPermission(entry.permissions)) {
      return false;
    }

    return true;
  });
}
