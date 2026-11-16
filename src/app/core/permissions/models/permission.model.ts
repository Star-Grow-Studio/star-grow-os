/**
 * Permisos funcionales de la aplicación.
 *
 * Convención: `<recurso>:<acción>`. El backend es la autoridad final; estos
 * permisos gobiernan la interfaz (visibilidad de módulos y acciones).
 */
export enum Permission {
  TENANT_VIEW = 'tenant:view',
  TENANT_MANAGE = 'tenant:manage',
  USER_VIEW = 'user:view',
  USER_MANAGE = 'user:manage',
  PROJECT_VIEW = 'project:view',
  PROJECT_MANAGE = 'project:manage',
  ASSIGNMENT_VIEW = 'assignment:view',
  ASSIGNMENT_MANAGE = 'assignment:manage',
  EMPLOYEE_VIEW = 'employee:view',
  EMPLOYEE_MANAGE = 'employee:manage',
  EVIDENCE_VIEW = 'evidence:view',
  EVIDENCE_MANAGE = 'evidence:manage',
  REPORT_VIEW = 'report:view',
  REPORT_MANAGE = 'report:manage',
  FEEDBACK_VIEW = 'feedback:view',
  FEEDBACK_MANAGE = 'feedback:manage',
  REQUEST_VIEW = 'request:view',
  REQUEST_MANAGE = 'request:manage',
  SETTINGS_VIEW = 'settings:view',
  SETTINGS_MANAGE = 'settings:manage',
}

/** Todos los permisos (para validación de respuestas del backend). */
export const PERMISSIONS: readonly Permission[] = Object.values(Permission);

/** Comprueba si un valor recibido del backend corresponde a un permiso conocido. */
export function isPermission(value: string): value is Permission {
  return (PERMISSIONS as readonly string[]).includes(value);
}

/** Filtra una lista de strings dejando sólo permisos conocidos. */
export function toPermissions(values: readonly string[]): readonly Permission[] {
  return values.filter(isPermission);
}
