import { Permission } from '@core/permissions/models/permission.model';
import { APP_URLS } from '@shared/constants/route-paths';

import type { TenantNavEntry } from './tenant-navigation.model';

/**
 * Módulos compartidos por todos los roles del tenant.
 * Los roles amplían esta base en lugar de repetir sus ítems.
 */
export const BASE_TENANT_NAVIGATION: readonly TenantNavEntry[] = [
  {
    id: 'dashboard',
    label: 'Panel',
    route: APP_URLS.app.dashboard,
    icon: 'dashboard',
    exact: true,
  },
  {
    id: 'projects',
    label: 'Proyectos',
    route: APP_URLS.app.projects,
    icon: 'folder',
    feature: 'projects',
    permissions: [Permission.PROJECT_VIEW],
    children: [
      {
        id: 'projects-all',
        label: 'Todos los proyectos',
        route: APP_URLS.app.projects,
        icon: 'folders',
        exact: true,
      },
      {
        id: 'projects-new',
        label: 'Agregar proyecto',
        route: `${APP_URLS.app.projects}/new`,
        icon: 'plus',
        exact: true,
      },
      {
        id: 'projects-areas',
        label: 'Áreas y subáreas',
        route: `${APP_URLS.app.projects}/areas`,
        action: 'projects-areas',
        icon: 'layers',
      },
      {
        id: 'projects-add-area',
        label: 'Agregar área',
        route: `${APP_URLS.app.projects}/areas`,
        action: 'projects-add-area',
        icon: 'plus',
      },
    ],
  },
  {
    id: 'assignments',
    label: 'Asignaciones',
    route: APP_URLS.app.assignments,
    icon: 'clipboard',
    feature: 'assignments',
    permissions: [Permission.ASSIGNMENT_VIEW],
  },
  {
    id: 'requests',
    label: 'Novedades',
    route: APP_URLS.app.requests,
    icon: 'bell',
    feature: 'requests',
    permissions: [Permission.REQUEST_VIEW],
  },
  {
    id: 'evidence',
    label: 'Evidencias',
    route: APP_URLS.app.evidence,
    icon: 'image',
    feature: 'evidence',
    permissions: [Permission.EVIDENCE_VIEW],
  },
];
