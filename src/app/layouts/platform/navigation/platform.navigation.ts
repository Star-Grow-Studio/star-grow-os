import { APP_URLS } from '@shared/constants/route-paths';
import type { NavItem } from '@shared/models/navigation.model';

/**
 * Navegación del área de plataforma (equipo de Star Grow Studio).
 *
 * No depende del tenant: son herramientas del operador del SaaS. El acceso ya
 * está restringido por `roleGuard([UserRole.PLATFORM_ADMIN])` en la ruta.
 */
export const PLATFORM_NAVIGATION: readonly NavItem[] = [
  { id: 'tenants', label: 'Empresas', route: APP_URLS.platform.tenants, icon: 'building' },
  { id: 'plans', label: 'Planes', route: APP_URLS.platform.plans, icon: 'credit-card' },
  { id: 'features', label: 'Módulos', route: APP_URLS.platform.features, icon: 'layers' },
];
