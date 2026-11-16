import type { Routes } from '@angular/router';

export const EVIDENCE_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/evidence-list/evidence-list.page').then((m) => m.EvidenceListPage),
    title: 'Evidencias',
  },
  {
    path: ':id',
    loadComponent: () =>
      import('./pages/evidence-detail/evidence-detail.page').then((m) => m.EvidenceDetailPage),
    title: 'Detalle de evidencia',
  },
];
