import type { Permission } from '@core/permissions/models/permission.model';
import type { UserRole } from '@core/permissions/models/role.model';

/**
 * Usuario autenticado de la plataforma.
 *
 * Modelo mínimo y extensible: los datos de perfil de negocio (cargo, área,
 * empresa) se añadirán cuando existan dichos módulos.
 */
export interface User {
  readonly id: string;
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly roles: readonly UserRole[];
  /** Permisos explícitos; si está vacío se derivan del rol. */
  readonly permissions: readonly Permission[];
  readonly avatarUrl?: string;
  /** Preferencia de idioma del usuario (BCP 47). */
  readonly locale?: string;
}

/** Nombre completo derivado del usuario. */
export function userDisplayName(user: User): string {
  const name = `${user.firstName} ${user.lastName}`.trim();

  return name.length > 0 ? name : user.email;
}
