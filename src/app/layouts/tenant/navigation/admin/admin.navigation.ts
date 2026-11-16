import { Permission } from '@core/permissions/models/permission.model';
import { UserRole } from '@core/permissions/models/role.model';
import { APP_URLS } from '@shared/constants/route-paths';

import { BASE_TENANT_NAVIGATION } from '../base.navigation';
import type { TenantNavEntry } from '../tenant-navigation.model';

/**
 * Navegación del administrador del tenant (Asignador): acceso completo de gestión.
 *
 * Enriquece el módulo de asignaciones con la pestaña independiente de Tareas
 * Recurrentes, exclusiva del rol Asignador (`TENANT_ADMIN` + `assignment:manage`).
 */
const ADMIN_BASE_NAVIGATION: readonly TenantNavEntry[] = BASE_TENANT_NAVIGATION.map((entry) => {
  if (entry.id !== 'assignments') {
    return entry;
  }

  return {
    ...entry,
    children: [
      {
        id: 'assignments-portfolio',
        label: 'Asignaciones de Cartera',
        route: APP_URLS.app.assignments,
        icon: 'clipboard',
        exact: true,
      },
      {
        id: 'assignments-recurrent',
        label: 'Tareas Recurrentes',
        route: APP_URLS.app.recurrentTasks,
        icon: 'repeat',
        exact: true,
        roles: [UserRole.TENANT_ADMIN],
        permissions: [Permission.ASSIGNMENT_MANAGE],
      },
    ],
  };
});

export const ADMIN_NAVIGATION: readonly TenantNavEntry[] = [
  ...ADMIN_BASE_NAVIGATION,
  {
    id: 'employees',
    label: 'Colaboradores',
    route: APP_URLS.app.employees,
    icon: 'users',
    feature: 'employees',
    permissions: [Permission.EMPLOYEE_VIEW],
  },
  {
    id: 'reports',
    label: 'Informes',
    route: APP_URLS.app.reports,
    icon: 'chart',
    feature: 'reports',
    permissions: [Permission.REPORT_VIEW],
  },
  {
    id: 'settings',
    label: 'Configuración',
    route: APP_URLS.app.settings,
    icon: 'settings',
    permissions: [Permission.SETTINGS_VIEW],
  },
];
