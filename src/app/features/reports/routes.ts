import type { Routes } from '@angular/router';

/**
 * Rutas del módulo de Informes y Reportes Técnicos (OPERA).
 * Conforme al esquema BDD `reports` y requerimientos de gestión operativa.
 */
export const REPORTS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/reports-list/reports-list.page').then((m) => m.ReportsListPage),
    title: 'Informes',
  },
];
