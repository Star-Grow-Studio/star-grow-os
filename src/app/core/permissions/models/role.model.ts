/**
 * Roles soportados por la plataforma.
 *
 * - PLATFORM_ADMIN: equipo de Star Grow Studio (opera la plataforma).
 * - TENANT_ADMIN: administrador de la empresa cliente.
 * - OWNER: propietario/patrocinador dentro del tenant (visión global).
 * - EMPLOYEE: colaborador del tenant.
 */
export enum UserRole {
  PLATFORM_ADMIN = 'PLATFORM_ADMIN',
  TENANT_ADMIN = 'TENANT_ADMIN',
  OWNER = 'OWNER',
  EMPLOYEE = 'EMPLOYEE',
}

/** Todos los roles (para validación y documentación). */
export const USER_ROLES: readonly UserRole[] = [
  UserRole.PLATFORM_ADMIN,
  UserRole.TENANT_ADMIN,
  UserRole.OWNER,
  UserRole.EMPLOYEE,
];

/**
 * Prioridad de roles, de mayor a menor privilegio.
 * Se usa para determinar el rol principal cuando un usuario tiene varios.
 */
export const ROLE_PRIORITY: readonly UserRole[] = [
  UserRole.PLATFORM_ADMIN,
  UserRole.TENANT_ADMIN,
  UserRole.OWNER,
  UserRole.EMPLOYEE,
];

/** Comprueba si un valor recibido del backend corresponde a un rol conocido. */
export function isUserRole(value: string): value is UserRole {
  return (USER_ROLES as readonly string[]).includes(value);
}
