import type { Routes } from '@angular/router';

export const REQUESTS_ROUTES: Routes = [
  {
    path: '',
    title: 'Novedades',
    loadComponent: () =>
      import('./pages/requests-list/requests-list.page').then((m) => m.RequestsListPage),
  },
  {
    path: ':id',
    title: 'Detalle de Novedad',
    loadComponent: () =>
      import('./pages/request-detail/request-detail.page').then((m) => m.RequestDetailPage),
  },
];
