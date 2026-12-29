// =============================================================================
// Star Grow OS · Routing de la aplicación
// -----------------------------------------------------------------------------
// Estructura de áreas:
//   /auth      → público (login, recuperación…)
//   /platform  → operación del SaaS (equipo Star Grow Studio)
//   /app       → área del tenant (cada quien según sus grupos)
//
// Todas las features se cargan con lazy loading: el bundle inicial sólo
// contiene el shell y la infraestructura.
// =============================================================================

import type { Routes } from '@angular/router';

import { authGuard, homeGuard } from '@core/auth/guards/auth.guard';
import { unsavedChangesGuard } from '@core/auth/guards/unsaved-changes.guard';
import { permissionGuard } from '@core/permissions/guards/permission.guard';
import { roleGuard } from '@core/permissions/guards/role.guard';
import { Permission } from '@core/permissions/models/permission.model';
import { UserRole } from '@core/permissions/models/role.model';
import { tenantGuard } from '@core/tenant/guards/tenant.guard';
import { tenantResolver } from '@core/tenant/resolvers/tenant.resolver';
import { TenantLayoutComponent } from '@layouts/tenant/tenant-layout.component';
import { AuthLayoutComponent } from '@layouts/auth/auth-layout.component';
import { StatusPageComponent } from '@shared/components/status-page/status-page.component';
import { APP_URLS, ROUTE_PATHS } from '@shared/constants/route-paths';

export const routes: Routes = [
  {
    // La raíz no pertenece a ninguna área: `homeGuard` decide el destino según
    // la sesión (inicio del rol o login). Sin componente ni `redirectTo`, porque
    // el destino depende del rol y el router no admite guards con `redirectTo`.
    path: ROUTE_PATHS.root,
    pathMatch: 'full',
    canActivate: [homeGuard],
    children: [],
  },
  {
    path: ROUTE_PATHS.auth,
    // El resolver es opcional aquí: aporta la marca del tenant al login sin
    // bloquear el acceso si no se puede cargar. Los guards se aplican por ruta hija
    // para permitir `/auth/select-context` y `/auth/change-password` con sesión parcial.
    resolve: { tenantConfig: tenantResolver },
    loadChildren: () => import('@features/auth/routes').then((module) => module.AUTH_ROUTES),
  },
  {
    path: ROUTE_PATHS.acceptInvitation,
    component: AuthLayoutComponent,
    resolve: { tenantConfig: tenantResolver },
    children: [
      {
        path: ROUTE_PATHS.root,
        loadComponent: () =>
          import('@features/auth/pages/accept-invitation/accept-invitation.page').then(
            (module) => module.AcceptInvitationPage,
          ),
        title: 'Aceptar invitación',
      },
    ],
  },
  {
    // Portal público de solicitudes y novedades (sin autenticación, accesible vía /solicitudes/:slug)
    path: ROUTE_PATHS.publicRequests,
    loadChildren: () =>
      import('@features/requests/public-routes').then((module) => module.PUBLIC_REQUESTS_ROUTES),
  },
  {
    path: ROUTE_PATHS.platform,
    canActivate: [authGuard, roleGuard([UserRole.PLATFORM_ADMIN])],
    canActivateChild: [unsavedChangesGuard],
    canDeactivate: [unsavedChangesGuard],
    loadChildren: () => import('@features/platform/routes').then((module) => module.PLATFORM_ROUTES),
  },
  {
    path: ROUTE_PATHS.app,
    component: TenantLayoutComponent,
    canActivate: [authGuard, tenantGuard],
    canActivateChild: [unsavedChangesGuard],
    canDeactivate: [unsavedChangesGuard],
    children: [
      {
        path: ROUTE_PATHS.root,
        pathMatch: 'full',
        redirectTo: ROUTE_PATHS.dashboard,
      },
      {
        path: ROUTE_PATHS.dashboard,
        loadChildren: () =>
          import('@features/dashboard/routes').then((module) => module.DASHBOARD_ROUTES),
      },
      {
        path: ROUTE_PATHS.projects,
        canActivate: [permissionGuard([Permission.PROJECT_VIEW])],
        loadChildren: () =>
          import('@features/projects/routes').then((module) => module.PROJECTS_ROUTES),
      },
      {
        path: ROUTE_PATHS.assignments,
        canActivate: [permissionGuard([Permission.ASSIGNMENT_VIEW])],
        loadChildren: () =>
          import('@features/assignments/routes').then((module) => module.ASSIGNMENTS_ROUTES),
      },
      {
        path: ROUTE_PATHS.employees,
        loadChildren: () =>
          import('@features/employees/routes').then((module) => module.EMPLOYEES_ROUTES),
      },
      {
        path: ROUTE_PATHS.evidence,
        canActivate: [permissionGuard([Permission.EVIDENCE_VIEW])],
        loadChildren: () =>
          import('@features/evidence/routes').then((module) => module.EVIDENCE_ROUTES),
      },
      {
        path: ROUTE_PATHS.reports,
        canActivate: [permissionGuard([Permission.REPORT_VIEW])],
        loadChildren: () =>
          import('@features/reports/routes').then((module) => module.REPORTS_ROUTES),
      },
      {
        path: ROUTE_PATHS.feedback,
        loadChildren: () =>
          import('@features/feedback/routes').then((module) => module.FEEDBACK_ROUTES),
      },
      {
        path: ROUTE_PATHS.requests,
        canActivate: [permissionGuard([Permission.REQUEST_VIEW])],
        loadChildren: () =>
          import('@features/requests/routes').then((module) => module.REQUESTS_ROUTES),
      },
      {
        path: 'solicitudes',
        redirectTo: ROUTE_PATHS.requests,
      },
      {
        path: ROUTE_PATHS.notifications,
        loadChildren: () =>
          import('@features/notifications/routes').then((module) => module.NOTIFICATIONS_ROUTES),
      },
      {
        path: ROUTE_PATHS.settings,
        loadChildren: () =>
          import('@features/settings/routes').then((module) => module.SETTINGS_ROUTES),
      },
    ],
  },
  {
    path: ROUTE_PATHS.forbidden,
    component: StatusPageComponent,
    title: 'Acceso denegado',
    data: {
      code: '403',
      title: 'No tienes acceso a esta sección',
      description:
        'Tus grupos de permisos no incluyen esta pantalla. Si crees que es un error, contacta al administrador de tu empresa.',
      actionLabel: 'Volver al panel',
      actionRoute: APP_URLS.app.dashboard,
    },
  },
  {
    path: ROUTE_PATHS.tenantUnavailable,
    component: StatusPageComponent,
    title: 'Empresa no disponible',
    data: {
      code: 'Tenant',
      title: 'No pudimos cargar la configuración de la empresa',
      description:
        'Comprueba la dirección desde la que accedes o inténtalo de nuevo en unos minutos.',
      actionLabel: 'Reintentar',
      actionRoute: APP_URLS.app.root,
    },
  },
  {
    path: ROUTE_PATHS.notFound,
    component: StatusPageComponent,
    title: 'Página no encontrada',
    data: {
      code: '404',
      title: 'La página que buscas no existe',
      description: 'Puede que el enlace esté desactualizado o que la sección haya cambiado.',
      actionLabel: 'Ir al panel',
      actionRoute: APP_URLS.app.dashboard,
    },
  },
];
