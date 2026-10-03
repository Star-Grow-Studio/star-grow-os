import type { Routes } from '@angular/router';

import { createPlaceholderRoutes } from '@shared/utils/placeholder-routes.util';

/**
 * Rutas del módulo de retroalimentación.
 * Pendiente de desarrollo: hoy expone la vista marcador compartida.
 */
export const FEEDBACK_ROUTES: Routes = createPlaceholderRoutes({
  title: 'Retroalimentación',
  description:
    'Aquí vivirá el ciclo de retroalimentación entre responsables y colaboradores sobre el trabajo entregado.',
});
