import type { Routes } from '@angular/router';

import { createPlaceholderRoutes } from '@shared/utils/placeholder-routes.util';

/**
 * Rutas de configuración del tenant.
 * Pendiente de desarrollo: hoy expone la vista marcador compartida.
 */
export const SETTINGS_ROUTES: Routes = createPlaceholderRoutes({
  title: 'Configuración',
  description:
    'Aquí vivirá la configuración del tenant: branding, preferencias regionales, módulos contratados y usuarios.',
});
