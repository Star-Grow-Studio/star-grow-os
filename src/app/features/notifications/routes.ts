import type { Routes } from '@angular/router';

import { createPlaceholderRoutes } from '@shared/utils/placeholder-routes.util';

/**
 * Rutas del centro de notificaciones del usuario.
 *
 * Nota: no confundir con `core/notifications`, que gestiona los avisos
 * efímeros de la interfaz (toasts). Este feature es el histórico persistente.
 * Pendiente de desarrollo: hoy expone la vista marcador compartida.
 */
export const NOTIFICATIONS_ROUTES: Routes = createPlaceholderRoutes({
  title: 'Notificaciones',
  description:
    'Aquí vivirá el histórico de avisos del usuario: menciones, vencimientos y cambios relevantes.',
});
