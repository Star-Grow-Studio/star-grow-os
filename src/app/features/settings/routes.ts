import type { Routes } from '@angular/router';

import { SettingsPage } from './pages/settings/settings.page';

/**
 * Rutas de configuración del tenant.
 * Expone la vista completa de configuración (Perfil, Seguridad, Preferencias,
 * Organización, Roles y permisos) según la especificación de Figma 07.
 */
export const SETTINGS_ROUTES: Routes = [
  {
    path: '',
    component: SettingsPage,
    title: 'Configuración',
  },
];
