import type { Routes } from '@angular/router';

export const PROJECTS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/projects-list/projects-list.page').then((m) => m.ProjectsListPage),
    title: 'Proyectos',
  },
  {
    path: 'new',
    loadComponent: () =>
      import('./pages/project-new/project-new.page').then((m) => m.ProjectNewPage),
    // Salir con datos sin guardar pide confirmación (ver `ProjectNewPage.canLeave`).
    canDeactivate: [(page: { canLeave(): boolean | Promise<boolean> }) => page.canLeave()],
    title: 'Nuevo proyecto',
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
