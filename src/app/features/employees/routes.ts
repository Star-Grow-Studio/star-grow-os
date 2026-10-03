import type { Routes } from '@angular/router';

import { createPlaceholderRoutes } from '@shared/utils/placeholder-routes.util';

/**
 * Rutas del módulo de colaboradores.
 * Pendiente de desarrollo: hoy expone la vista marcador compartida.
 */
export const EMPLOYEES_ROUTES: Routes = createPlaceholderRoutes({
  title: 'Colaboradores',
  description:
    'Aquí vivirá la gestión de personas del tenant: perfiles, roles internos, equipos y disponibilidad.',
});
