import type { Routes } from '@angular/router';

import { roleGuard } from '@core/permissions/guards/role.guard';
import { UserRole } from '@core/permissions/models/role.model';

/**
 * Rutas del módulo de Colaboradores.
 */
export const EMPLOYEES_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/employees-list/employees-list.page').then(
        (m) => m.EmployeesListPage,
      ),
    title: 'Colaboradores',
    canActivate: [roleGuard([UserRole.TENANT_ADMIN, UserRole.PLATFORM_ADMIN])],
  },
];
