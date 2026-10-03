import type { Routes } from '@angular/router';

import { createPlaceholderRoutes } from '@shared/utils/placeholder-routes.util';

/**
 * Rutas del módulo de asignaciones.
 * Pendiente de desarrollo: hoy expone la vista marcador compartida.
 */
export const ASSIGNMENTS_ROUTES: Routes = createPlaceholderRoutes({
  title: 'Asignaciones',
  description:
    'Aquí vivirá la asignación de trabajo a colaboradores: carga por persona, prioridades y seguimiento.',
});
