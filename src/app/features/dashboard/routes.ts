import type { Routes } from '@angular/router';

import { ROUTE_PATHS } from '@shared/constants/route-paths';

import { provideDashboard } from './services/dashboard.providers';

/**
 * Rutas del panel.
 *
 * El estado del panel y su puerto de datos se proveen aquí: se comparten entre
 * la página y sus componentes, y se liberan al salir del área sin contaminar la
 * sesión.
 */
export const DASHBOARD_ROUTES: Routes = [
  {
    path: ROUTE_PATHS.root,
    loadComponent: () => import('./pages/dashboard/dashboard.page').then((module) => module.DashboardPage),
    title: 'Panel',
    providers: [provideDashboard()],
  },
];

