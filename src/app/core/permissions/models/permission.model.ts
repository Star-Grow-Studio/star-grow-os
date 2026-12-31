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
  // Con el mismo código que en `api-stos`.
  PROJECT_PORTFOLIO = 'projects:portfolio',
  PROJECT_CREATE = 'projects:create',
  PROJECT_UPDATE = 'projects:update',
  ASSIGNMENT_PLAN = 'assignments:plan',
  GROUP_MANAGE = 'users:manage-groups',
  COMPANY_SETTINGS_VIEW = 'settings:read',
}

/** Todos los permisos (para validación de respuestas del backend). */
export const PERMISSIONS: readonly Permission[] = Object.values(Permission);

/** Comprueba si un valor recibido del backend corresponde a un permiso conocido. */
export function isPermission(value: string): value is Permission {
  return (PERMISSIONS as readonly string[]).includes(value);
}

/** Códigos de `api-stos` que abren cada permiso de la interfaz. */
const BACKEND_GRANTS: Readonly<Partial<Record<Permission, readonly string[]>>> = {
  [Permission.PROJECT_VIEW]: ['projects:read'],
  [Permission.PROJECT_MANAGE]: ['projects:create', 'projects:update', 'projects:archive'],
  [Permission.ASSIGNMENT_VIEW]: ['assignments:read'],
  [Permission.ASSIGNMENT_MANAGE]: ['assignments:create'],
  [Permission.EMPLOYEE_VIEW]: ['employees:read'],
  [Permission.EMPLOYEE_MANAGE]: ['employees:manage'],
  [Permission.EVIDENCE_VIEW]: ['evidence:read'],
  [Permission.EVIDENCE_MANAGE]: ['evidence:upload', 'evidence:review'],
  [Permission.REPORT_VIEW]: ['reports:read'],
  [Permission.REPORT_MANAGE]: ['reports:export'],
  [Permission.FEEDBACK_VIEW]: ['feedback:read'],
  [Permission.FEEDBACK_MANAGE]: ['feedback:create'],
  [Permission.REQUEST_VIEW]: ['requests:read'],
  [Permission.REQUEST_MANAGE]: ['requests:manage', 'requests:convert'],
  [Permission.USER_VIEW]: ['users:read'],
  [Permission.USER_MANAGE]: ['users:create', 'users:update', 'users:assign-role'],
  [Permission.SETTINGS_MANAGE]: ['settings:update'],
};

/** Traduce lo que devuelve `GET /me/access`; así el menú sigue los grupos de cada persona. */
export function permissionsFromBackend(codes: readonly string[]): readonly Permission[] {
  const granted = PERMISSIONS.filter(
    (permission) => codes.includes(permission) || BACKEND_GRANTS[permission]?.some((code) => codes.includes(code)),
  );
  // La cuenta propia (perfil, seguridad, preferencias) la puede abrir cualquiera.
  return [...new Set([...granted, Permission.SETTINGS_VIEW])];
}

/** Filtra una lista de strings dejando sólo permisos conocidos. */
export function toPermissions(values: readonly string[]): readonly Permission[] {
  return values.filter(isPermission);
}
