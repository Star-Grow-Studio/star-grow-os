import type { Routes } from '@angular/router';

export const PROFILE_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/profile/profile.page').then((m) => m.ProfilePage),
    title: 'Mi Perfil · Star Grow OS',
  },
];
