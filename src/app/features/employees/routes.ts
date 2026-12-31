import type { Routes } from '@angular/router';

import { anyPermissionGuard } from '@core/permissions/guards/any-permission.guard';
import { Permission } from '@core/permissions/models/permission.model';
import { APP_URLS, ROUTE_PATHS } from '@shared/constants/route-paths';

/**
 * Rutas de Usuarios y permisos.
 */
export const EMPLOYEES_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/employees-list/employees-list.page').then((m) => m.EmployeesListPage),
    title: 'Usuarios y permisos',
    // Quien solo configura grupos entra directo a ellos.
    canActivate: [anyPermissionGuard([Permission.USER_VIEW, Permission.EMPLOYEE_VIEW], APP_URLS.app.groups)],
  },
  {
    path: ROUTE_PATHS.groups,
    loadComponent: () => import('./pages/groups/groups.page').then((m) => m.GroupsPage),
    title: 'Grupos',
    canActivate: [anyPermissionGuard([Permission.USER_VIEW, Permission.GROUP_MANAGE])],
  },
  {
    path: ROUTE_PATHS.invitations,
    loadComponent: () => import('./pages/invitations/invitations.page').then((m) => m.InvitationsPage),
    title: 'Invitaciones',
    canActivate: [anyPermissionGuard([Permission.USER_VIEW])],
  },
];
