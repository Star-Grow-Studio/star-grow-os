import type { Routes } from '@angular/router';

export const PUBLIC_REQUESTS_ROUTES: Routes = [
  {
    path: 'seguimiento',
    title: 'Seguimiento de Novedad',
    loadComponent: () =>
      import('./pages/public-tracking/public-tracking.page').then((m) => m.PublicTrackingPage),
  },
  {
    path: 'seguimiento/:token',
    title: 'Seguimiento de Novedad',
    loadComponent: () =>
      import('./pages/public-tracking/public-tracking.page').then((m) => m.PublicTrackingPage),
  },
  {
    path: ':slug/seguimiento',
    title: 'Seguimiento de Novedad',
    loadComponent: () =>
      import('./pages/public-tracking/public-tracking.page').then((m) => m.PublicTrackingPage),
  },
  {
    path: ':slug',
    title: 'Portal de Solicitudes y Novedades',
    loadComponent: () =>
      import('./pages/public-portal/public-portal.page').then((m) => m.PublicPortalPage),
  },
];
