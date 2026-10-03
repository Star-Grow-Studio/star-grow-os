import type { Routes } from '@angular/router';

import { createPlaceholderRoutes } from '@shared/utils/placeholder-routes.util';

/**
 * Rutas del módulo de proyectos.
 * Pendiente de desarrollo: hoy expone la vista marcador compartida.
 * Al implementarlo, este archivo pasa a apuntar a las páginas reales.
 */
export const PROJECTS_ROUTES: Routes = createPlaceholderRoutes({
  title: 'Proyectos',
  description:
    'Aquí vivirán la planificación y el seguimiento de proyectos del tenant: creación, estados, responsables y fechas.',
});
