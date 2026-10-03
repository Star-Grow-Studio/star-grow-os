import type { Routes } from '@angular/router';

import { createPlaceholderRoute } from '@shared/utils/placeholder-routes.util';
import { PlatformLayoutComponent } from '@layouts/platform/platform-layout.component';
import { ROUTE_PATHS } from '@shared/constants/route-paths';

import { provideTenantsApi } from './services/tenants-api.providers';

/** Subrutas del área de empresas. */
const TENANTS_SEGMENT = ROUTE_PATHS.tenants;

/**
 * Rutas del área de plataforma (equipo Star Grow Studio).
 *
 * El puerto de empresas se provee aquí para que lista, ficha y asistente
 * compartan instancia (y, con backend simulado, los cambios se vean al volver).
 */
export const PLATFORM_ROUTES: Routes = [
  {
    path: ROUTE_PATHS.root,
    component: PlatformLayoutComponent,
    providers: [provideTenantsApi()],
    children: [
      {
        path: ROUTE_PATHS.root,
        pathMatch: 'full',
        redirectTo: ROUTE_PATHS.tenants,
      },
      {
        path: TENANTS_SEGMENT,
        loadComponent: () =>
          import('./pages/tenants/tenants.page').then((module) => module.TenantsPage),
        title: 'Empresas',
      },
      {
        path: `${TENANTS_SEGMENT}/new`,
        loadComponent: () =>
          import('./pages/tenant-wizard/tenant-wizard.page').then(
            (module) => module.TenantWizardPage,
          ),
        title: 'Nueva empresa',
      },
      {
        path: `${TENANTS_SEGMENT}/:slug/edit`,
        loadComponent: () =>
          import('./pages/tenant-wizard/tenant-wizard.page').then(
            (module) => module.TenantWizardPage,
          ),
        title: 'Configurar empresa',
      },
      {
        path: `${TENANTS_SEGMENT}/:slug`,
        loadComponent: () =>
          import('./pages/tenant-detail/tenant-detail.page').then(
            (module) => module.TenantDetailPage,
          ),
        title: 'Ficha de empresa',
      },
      createPlaceholderRoute({
        path: ROUTE_PATHS.plans,
        title: 'Planes',
        description:
          'Aquí vivirá la gestión comercial de los planes: precios, módulos incluidos y límites.',
      }),
      createPlaceholderRoute({
        path: ROUTE_PATHS.features,
        title: 'Módulos',
        description:
          'Aquí vivirá el catálogo de módulos de la plataforma y su disponibilidad por plan.',
      }),
    ],
  },
];

