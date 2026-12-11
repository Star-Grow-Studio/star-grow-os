import { inject } from '@angular/core';
import { Router, type Routes } from '@angular/router';

import { permissionGuard } from '@core/permissions/guards/permission.guard';
import { roleGuard } from '@core/permissions/guards/role.guard';
import { Permission } from '@core/permissions/models/permission.model';
import { UserRole } from '@core/permissions/models/role.model';
import { PermissionService } from '@core/permissions/services/permission.service';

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
      import('./pages/assignment-board/assignment-board.page').then(
        (m) => m.AssignmentBoardPage,
      ),
    title: 'Asignaciones',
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
    path: 'new',
    canActivate: [
      () =>
        inject(PermissionService).hasBackendPermission('assignments:create') ||
        inject(Router).createUrlTree(['/app/assignments']),
    ],
    loadComponent: () =>
      import('./pages/assignment-new/assignment-new.page').then((m) => m.AssignmentNewPage),
    title: 'Nueva asignación',
  },
  {
    path: ':id',
    loadComponent: () =>
      import('./pages/assignment-view/assignment-view.page').then(
        (m) => m.AssignmentViewPage,
      ),
    title: 'Detalle de la asignación',
  },
];
