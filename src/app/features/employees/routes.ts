import type { Routes } from '@angular/router';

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
  },
];
