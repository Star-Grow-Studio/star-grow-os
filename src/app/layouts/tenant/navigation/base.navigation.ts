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
    id: 'evidence',
    label: 'Evidencias',
    route: APP_URLS.app.evidence,
    icon: 'image',
    feature: 'evidence',
    permissions: [Permission.EVIDENCE_VIEW],
  },
];
