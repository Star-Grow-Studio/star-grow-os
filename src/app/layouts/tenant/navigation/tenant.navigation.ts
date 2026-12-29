import { Permission } from '@core/permissions/models/permission.model';
import { APP_URLS } from '@shared/constants/route-paths';

import type { TenantNavEntry } from './tenant-navigation.model';

/**
 * Menú de la empresa. Es el mismo para todos: cada quien ve lo que permiten sus
 * grupos y el plan contratado.
 */
export const TENANT_NAVIGATION: readonly TenantNavEntry[] = [
  {
    id: 'dashboard',
    label: 'Panel',
    route: APP_URLS.app.dashboard,
    icon: 'dashboard',
    exact: true,
  },
  {
    id: 'projects',
    label: 'Proyectos',
    route: APP_URLS.app.projects,
    icon: 'folder',
    feature: 'projects',
    permissions: [Permission.PROJECT_PORTFOLIO],
    children: [
      {
        id: 'projects-all',
        label: 'Todos los proyectos',
        route: APP_URLS.app.projects,
        icon: 'folders',
        exact: true,
      },
      {
        id: 'projects-new',
        label: 'Agregar proyecto',
        route: `${APP_URLS.app.projects}/new`,
        icon: 'plus',
        exact: true,
        permissions: [Permission.PROJECT_CREATE],
      },
      {
        id: 'projects-areas',
        label: 'Áreas y subáreas',
        route: `${APP_URLS.app.projects}/areas`,
        action: 'projects-areas',
        icon: 'layers',
      },
      {
        id: 'projects-add-area',
        label: 'Agregar área',
        route: `${APP_URLS.app.projects}/areas`,
        action: 'projects-add-area',
        icon: 'plus',
        permissions: [Permission.PROJECT_UPDATE],
      },
    ],
  },
  {
    id: 'assignments',
    label: 'Asignaciones',
    route: APP_URLS.app.assignments,
    icon: 'clipboard',
    feature: 'assignments',
    permissions: [Permission.ASSIGNMENT_VIEW],
    children: [
      {
        id: 'assignments-portfolio',
        label: 'Asignaciones',
        route: APP_URLS.app.assignments,
        icon: 'clipboard',
        exact: true,
      },
      {
        id: 'assignments-recurrent',
        label: 'Plan de trabajo',
        route: APP_URLS.app.recurrentTasks,
        icon: 'repeat',
        exact: true,
        permissions: [Permission.ASSIGNMENT_MANAGE],
      },
    ],
  },
  {
    id: 'requests',
    label: 'Novedades',
    route: APP_URLS.app.requests,
    icon: 'bell',
    feature: 'requests',
    permissions: [Permission.REQUEST_VIEW],
  },
  {
    id: 'evidence',
    label: 'Evidencias',
    route: APP_URLS.app.evidence,
    icon: 'image',
    feature: 'evidence',
    permissions: [Permission.EVIDENCE_VIEW],
  },
  // Sin `feature`: repartir permisos está en todos los planes.
  {
    id: 'employees',
    label: 'Usuarios y permisos',
    route: APP_URLS.app.employees,
    icon: 'users',
    permissions: [Permission.USER_VIEW, Permission.EMPLOYEE_VIEW, Permission.GROUP_MANAGE],
    children: [
      {
        id: 'employees-users',
        label: 'Usuarios',
        route: APP_URLS.app.employees,
        icon: 'user',
        exact: true,
        permissions: [Permission.USER_VIEW, Permission.EMPLOYEE_VIEW],
      },
      {
        id: 'employees-groups',
        label: 'Grupos',
        route: APP_URLS.app.groups,
        icon: 'shield',
        exact: true,
        permissions: [Permission.USER_VIEW, Permission.GROUP_MANAGE],
      },
      {
        id: 'employees-invitations',
        label: 'Invitaciones',
        route: APP_URLS.app.invitations,
        icon: 'mail',
        exact: true,
        permissions: [Permission.USER_VIEW],
      },
    ],
  },
  {
    id: 'reports',
    label: 'Informes',
    route: APP_URLS.app.reports,
    icon: 'chart',
    feature: 'reports',
    permissions: [Permission.REPORT_VIEW],
  },
  // La cuenta propia se abre desde el menú de usuario.
  {
    id: 'settings',
    label: 'Configuración',
    route: APP_URLS.app.settings,
    icon: 'settings',
    permissions: [Permission.COMPANY_SETTINGS_VIEW],
  },
];
