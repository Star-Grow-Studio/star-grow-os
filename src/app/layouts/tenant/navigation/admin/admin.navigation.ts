import { Permission } from '@core/permissions/models/permission.model';
import { APP_URLS } from '@shared/constants/route-paths';

import { BASE_TENANT_NAVIGATION } from '../base.navigation';
import type { TenantNavEntry } from '../tenant-navigation.model';

/** Navegación del administrador del tenant: acceso completo de gestión. */
export const ADMIN_NAVIGATION: readonly TenantNavEntry[] = [
  ...BASE_TENANT_NAVIGATION,
  {
    id: 'employees',
    label: 'Colaboradores',
    route: APP_URLS.app.employees,
    icon: 'users',
    feature: 'employees',
    permissions: [Permission.EMPLOYEE_VIEW],
  },
  {
    id: 'reports',
    label: 'Informes',
    route: APP_URLS.app.reports,
    icon: 'chart',
    feature: 'reports',
    permissions: [Permission.REPORT_VIEW],
  },
  {
    id: 'feedback',
    label: 'Retroalimentación',
    route: APP_URLS.app.feedback,
    icon: 'message',
    feature: 'feedback',
    permissions: [Permission.FEEDBACK_VIEW],
  },
  {
    id: 'settings',
    label: 'Configuración',
    route: APP_URLS.app.settings,
    icon: 'settings',
    permissions: [Permission.SETTINGS_VIEW],
  },
];
