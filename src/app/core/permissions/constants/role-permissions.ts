import { Permission } from '@core/permissions/models/permission.model';
import { UserRole } from '@core/permissions/models/role.model';

/**
 * Matriz por defecto rol → permisos.
 *
 * Se usa cuando la API no envía permisos explícitos en el perfil del usuario.
 * Es la representación inicial de las reglas de negocio: ampliarla aquí y, en
 * paralelo, en el backend (que es la autoridad final).
 */
export const ROLE_PERMISSIONS: Readonly<Record<UserRole, readonly Permission[]>> = {
  [UserRole.PLATFORM_ADMIN]: [
    Permission.TENANT_VIEW,
    Permission.TENANT_MANAGE,
    Permission.USER_VIEW,
    Permission.USER_MANAGE,
    Permission.PROJECT_VIEW,
    Permission.REPORT_VIEW,
    Permission.SETTINGS_VIEW,
  ],
  [UserRole.TENANT_ADMIN]: [
    Permission.USER_VIEW,
    Permission.USER_MANAGE,
    Permission.PROJECT_VIEW,
    Permission.PROJECT_MANAGE,
    Permission.ASSIGNMENT_VIEW,
    Permission.ASSIGNMENT_MANAGE,
    Permission.EMPLOYEE_VIEW,
    Permission.EMPLOYEE_MANAGE,
    Permission.EVIDENCE_VIEW,
    Permission.EVIDENCE_MANAGE,
    Permission.REPORT_VIEW,
    Permission.REPORT_MANAGE,
    Permission.FEEDBACK_VIEW,
    Permission.FEEDBACK_MANAGE,
    Permission.REQUEST_VIEW,
    Permission.REQUEST_MANAGE,
    Permission.SETTINGS_VIEW,
    Permission.SETTINGS_MANAGE,
  ],
  [UserRole.OWNER]: [
    Permission.PROJECT_VIEW,
    Permission.ASSIGNMENT_VIEW,
    Permission.EMPLOYEE_VIEW,
    Permission.EVIDENCE_VIEW,
    Permission.REPORT_VIEW,
    Permission.REPORT_MANAGE,
    Permission.FEEDBACK_VIEW,
    Permission.REQUEST_VIEW,
    Permission.SETTINGS_VIEW,
  ],
  [UserRole.EMPLOYEE]: [
    Permission.PROJECT_VIEW,
    Permission.ASSIGNMENT_VIEW,
    Permission.EVIDENCE_VIEW,
    Permission.EVIDENCE_MANAGE,
    Permission.FEEDBACK_VIEW,
    Permission.REQUEST_VIEW,
    Permission.REQUEST_MANAGE,
  ],
};

/** Permisos por defecto de un rol. */
export function permissionsForRole(role: UserRole): readonly Permission[] {
  return ROLE_PERMISSIONS[role];
}

/** Unión sin duplicados de los permisos de varios roles. */
export function permissionsForRoles(roles: readonly UserRole[]): readonly Permission[] {
  const merged = new Set<Permission>();

  for (const role of roles) {
    for (const permission of ROLE_PERMISSIONS[role]) {
      merged.add(permission);
    }
  }

  return [...merged];
}
