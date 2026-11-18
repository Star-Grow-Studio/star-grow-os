import type { Routes } from '@angular/router';

/**
 * Rutas del centro de notificaciones del usuario.
 */
export const NOTIFICATIONS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/notifications/notifications.page').then((m) => m.NotificationsPage),
    title: 'Notificaciones · Star Grow OS',
  },
];
