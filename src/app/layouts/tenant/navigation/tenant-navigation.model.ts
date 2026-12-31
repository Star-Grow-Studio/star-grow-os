import type { Permission } from '@core/permissions/models/permission.model';
import type { TenantFeatureKey } from '@core/tenant/models/tenant-features.model';
import type { NavItem } from '@shared/models/navigation.model';

/**
 * Ítem de navegación del área de tenant.
 *
 * Extiende `NavItem` con los requisitos de visibilidad: módulo contratado,
 * permisos. El filtrado lo aplica `TenantNavigationService`.
 */
export interface TenantNavEntry extends NavItem {
  /** Módulo que debe estar habilitado en el tenant. */
  readonly feature?: TenantFeatureKey;
  /** Permisos aceptados; basta con poseer uno. */
  readonly permissions?: readonly Permission[];
  /** Subsecciones con posibles restricciones propias de visibilidad. */
  readonly children?: readonly TenantNavEntry[];
}
