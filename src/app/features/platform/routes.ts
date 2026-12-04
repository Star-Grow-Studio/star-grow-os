import type { Routes } from '@angular/router';

import { PlatformLayoutComponent } from '@layouts/platform/platform-layout.component';
import { ROUTE_PATHS } from '@shared/constants/route-paths';

import { provideModulesApi } from './services/modules-api.providers';
import { providePlansApi } from './services/plans-api.providers';
import { provideTenantsApi } from './services/tenants-api.providers';

/** Subrutas del área de empresas. */
const TENANTS_SEGMENT = ROUTE_PATHS.tenants;

/**
 * Rutas del área de plataforma (equipo Star Grow Studio).
 *
 * Los puertos de empresas, planes y módulos se proveen aquí para que las
 * vistas del área compartan instancia.
 */
export const PLATFORM_ROUTES: Routes = [
  {
    path: ROUTE_PATHS.root,
    component: PlatformLayoutComponent,
    providers: [provideTenantsApi(), providePlansApi(), provideModulesApi()],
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
      {
        path: ROUTE_PATHS.plans,
        loadComponent: () =>
          import('./pages/plans/plans.page').then((module) => module.PlansPage),
        title: 'Planes',
      },
      {
        path: ROUTE_PATHS.features,
        loadComponent: () =>
          import('./pages/features/features.page').then((module) => module.FeaturesPage),
        title: 'Módulos',
      },
    ],
  },
];
