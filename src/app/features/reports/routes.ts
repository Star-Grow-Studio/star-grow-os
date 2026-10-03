import type { Routes } from '@angular/router';

import { createPlaceholderRoutes } from '@shared/utils/placeholder-routes.util';

/**
 * Rutas del módulo de informes.
 * Pendiente de desarrollo: hoy expone la vista marcador compartida.
 */
export const REPORTS_ROUTES: Routes = createPlaceholderRoutes({
  title: 'Informes',
  description:
    'Aquí vivirán los informes y tableros de seguimiento del tenant, con exportación a PDF/Excel.',
});
