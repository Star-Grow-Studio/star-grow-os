import type { Routes } from '@angular/router';

import { AuthLayoutComponent } from '@layouts/auth/auth-layout.component';
import { ROUTE_PATHS } from '@shared/constants/route-paths';

/**
 * Rutas públicas de autenticación.
 *
 * El layout envuelve todas las vistas del área; cada página se carga de forma
 * diferida (`loadComponent`) para mantener pequeño el bundle inicial.
 */
export const AUTH_ROUTES: Routes = [
  {
    path: ROUTE_PATHS.root,
    component: AuthLayoutComponent,
    children: [
      {
        path: ROUTE_PATHS.root,
        pathMatch: 'full',
        redirectTo: ROUTE_PATHS.login,
      },
      {
        path: ROUTE_PATHS.login,
        loadComponent: () => import('./pages/login/login.page').then((module) => module.LoginPage),
        title: 'Iniciar sesión',
      },
    ],
  },
];
