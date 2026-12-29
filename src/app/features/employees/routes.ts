import type { Routes } from '@angular/router';

import { roleGuard } from '@core/permissions/guards/role.guard';
import { UserRole } from '@core/permissions/models/role.model';
import { ROUTE_PATHS } from '@shared/constants/route-paths';

/**
 * Rutas de Usuarios y permisos.
 */
export const EMPLOYEES_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/employees-list/employees-list.page').then(
        (m) => m.EmployeesListPage,
      ),
    title: 'Usuarios y permisos',
    canActivate: [roleGuard([UserRole.TENANT_ADMIN, UserRole.PLATFORM_ADMIN])],
  },
  {
    path: ROUTE_PATHS.invitations,
    loadComponent: () => import('./pages/invitations/invitations.page').then((m) => m.InvitationsPage),
    title: 'Invitaciones',
    canActivate: [roleGuard([UserRole.TENANT_ADMIN, UserRole.PLATFORM_ADMIN])],
  },
];
