import type { Routes } from '@angular/router';

import { permissionGuard } from '@core/permissions/guards/permission.guard';
import { Permission } from '@core/permissions/models/permission.model';

export const PROJECTS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/projects-list/projects-list.page').then((m) => m.ProjectsListPage),
    title: 'Proyectos',
    canActivate: [permissionGuard([Permission.PROJECT_PORTFOLIO])],
  },
  {
    path: 'new',
    loadComponent: () =>
      import('./pages/project-new/project-new.page').then((m) => m.ProjectNewPage),
    title: 'Nuevo proyecto',
    canActivate: [permissionGuard([Permission.PROJECT_CREATE])],
  },
  {
    path: ':id',
    loadComponent: () =>
      import('./pages/project-detail/project-detail.page').then((m) => m.ProjectDetailPage),
    title: 'Detalle del proyecto',
  },
  {
    path: ':id/areas',
    loadComponent: () =>
      import('./pages/project-areas/project-areas.page').then((m) => m.ProjectAreasPage),
    title: 'Áreas y subáreas',
  },
];
