import { UserRole } from '@core/permissions/models/role.model';

/** Nombre para mostrar de cada rol (presentación; no es una regla de permisos). */
export const ROLE_LABELS: Readonly<Record<UserRole, string>> = {
  [UserRole.PLATFORM_ADMIN]: 'Administrador de plataforma',
  [UserRole.TENANT_ADMIN]: 'Administrador',
  [UserRole.OWNER]: 'Responsable del proyecto',
  [UserRole.EMPLOYEE]: 'Colaborador',
};

/** Etiqueta legible de un rol; cadena vacía si no hay rol. */
export function roleLabel(role: UserRole | null): string {
  return role ? ROLE_LABELS[role] : '';
}
