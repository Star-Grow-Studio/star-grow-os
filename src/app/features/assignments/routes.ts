import type { Routes } from '@angular/router';

import { permissionGuard } from '@core/permissions/guards/permission.guard';
import { roleGuard } from '@core/permissions/guards/role.guard';
import { Permission } from '@core/permissions/models/permission.model';
import { UserRole } from '@core/permissions/models/role.model';

/**
 * Rutas del módulo de asignaciones (OperApp).
 *
 * La ruta `recurrent` se declara antes que `:id` para evitar colisiones de
 * segmento dinámico y se restringe estrictamente al rol Asignador (`TENANT_ADMIN`
 * con `assignment:manage`).
 */
export const ASSIGNMENTS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/assignments-list/assignments-list.page').then(
        (m) => m.AssignmentsListPage,
      ),
    title: 'Asignaciones de Cartera',
  },
  {
    path: 'recurrent',
    canActivate: [
      roleGuard([UserRole.TENANT_ADMIN]),
      permissionGuard([Permission.ASSIGNMENT_MANAGE]),
    ],
    loadComponent: () =>
      import('./pages/recurrent-tasks/recurrent-tasks.page').then(
        (m) => m.RecurrentTasksPage,
      ),
    title: 'Tareas recurrentes',
  },
  {
    path: ':id',
    loadComponent: () =>
      import('./pages/assignment-detail/assignment-detail.page').then(
        (m) => m.AssignmentDetailPage,
      ),
    title: 'Detalle de la asignación',
  },
];
