import { Permission } from '@core/permissions/models/permission.model';
import { APP_URLS } from '@shared/constants/route-paths';

import { BASE_TENANT_NAVIGATION } from '../base.navigation';
import type { TenantNavEntry } from '../tenant-navigation.model';

/** Navegación del colaborador: sólo los módulos operativos que le aplican (el empleado no ve proyectos). */
export const EMPLOYEE_NAVIGATION: readonly TenantNavEntry[] = [
  ...BASE_TENANT_NAVIGATION.filter((entry) => entry.id !== 'projects'),
];
