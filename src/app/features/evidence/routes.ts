import type { Routes } from '@angular/router';

import { createPlaceholderRoutes } from '@shared/utils/placeholder-routes.util';

/**
 * Rutas del módulo de evidencias.
 * Pendiente de desarrollo: hoy expone la vista marcador compartida.
 */
export const EVIDENCE_ROUTES: Routes = createPlaceholderRoutes({
  title: 'Evidencias',
  description:
    'Aquí vivirá la carga y validación de evidencias (archivos e imágenes) asociadas a proyectos y asignaciones.',
});
