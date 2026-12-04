import type { Routes } from '@angular/router';

import { guestGuard, pendingAuthGuard } from '@core/auth/guards/auth.guard';
import { AuthLayoutComponent } from '@layouts/auth/auth-layout.component';
import { ROUTE_PATHS } from '@shared/constants/route-paths';

/**
 * Rutas públicas e intermedias de autenticación.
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
        canActivate: [guestGuard],
        loadComponent: () => import('./pages/login/login.page').then((module) => module.LoginPage),
        title: 'Iniciar sesión',
      },
      {
        path: ROUTE_PATHS.forgotPassword,
        canActivate: [guestGuard],
        loadComponent: () =>
          import('./pages/forgot-password/forgot-password.page').then(
            (module) => module.ForgotPasswordPage,
          ),
        title: 'Recuperar contraseña',
      },
      {
        path: ROUTE_PATHS.selectContext,
        canActivate: [pendingAuthGuard],
        loadComponent: () =>
          import('./pages/select-context/select-context.page').then(
            (module) => module.SelectContextPage,
          ),
        title: 'Seleccionar contexto',
      },
      {
        path: ROUTE_PATHS.changePassword,
        canActivate: [pendingAuthGuard],
        loadComponent: () =>
          import('./pages/change-password/change-password.page').then(
            (module) => module.ChangePasswordPage,
          ),
        title: 'Cambiar contraseña',
      },
    ],
  },
];
