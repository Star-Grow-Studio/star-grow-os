import { Injectable } from '@angular/core';
import { delay, of, throwError, type Observable } from 'rxjs';

import type { PlatformModuleCatalogItem } from '../models/platform-module.model';
import { ModulesApi } from './modules-api';

const MOCK_LATENCY_MS = 120;

const MOCK_PLANS_MAP = new Map([
  ['plan-basic', { id: 'plan-basic', code: 'basic', name: 'Básico', isActive: true }],
  [
    'plan-professional',
    { id: 'plan-professional', code: 'professional', name: 'Profesional', isActive: true },
  ],
]);

const INITIAL_CATALOG: readonly PlatformModuleCatalogItem[] = [
  {
    code: 'projects',
    name: 'Proyectos',
    description: 'Planifica proyectos, áreas de trabajo y fechas de entrega.',
    scope: 'tenant',
    assignable: true,
    plans: [MOCK_PLANS_MAP.get('plan-basic')!, MOCK_PLANS_MAP.get('plan-professional')!],
    permissions: [
      { code: 'projects:access', name: 'Acceder a Proyectos', type: 'module_access' },
      { code: 'projects:read', name: 'Ver proyectos', type: 'action' },
    ],
  },
  {
    code: 'employees',
    name: 'Usuarios y permisos',
    description: 'Gestiona perfiles, equipos y disponibilidad de las personas.',
    scope: 'tenant',
    assignable: true,
    plans: [MOCK_PLANS_MAP.get('plan-professional')!],
    permissions: [
      { code: 'employees:access', name: 'Acceder a Usuarios y permisos', type: 'module_access' },
      { code: 'employees:read', name: 'Ver usuarios', type: 'action' },
    ],
  },
  {
    code: 'users',
    name: 'Usuarios',
    description: 'Núcleo de cuentas y roles dentro de la empresa.',
    scope: 'tenant',
    assignable: false,
    plans: [],
    permissions: [{ code: 'users:read', name: 'Ver usuarios', type: 'action' }],
  },
];

/**
 * Implementación en memoria del catálogo de módulos para desarrollo sin backend.
 */
@Injectable()
export class MockModulesApi extends ModulesApi {
  private catalog: PlatformModuleCatalogItem[] = [...INITIAL_CATALOG];

  override listCatalog(): Observable<readonly PlatformModuleCatalogItem[]> {
    return of([...this.catalog]).pipe(delay(MOCK_LATENCY_MS));
  }

  override setModulePlans(
    code: string,
    planIds: readonly string[],
  ): Observable<PlatformModuleCatalogItem> {
    const existing = this.catalog.find((item) => item.code === code);
    if (!existing) {
      return throwError(() => new Error('Módulo no encontrado.'));
    }

    const updated: PlatformModuleCatalogItem = {
      ...existing,
      plans: planIds
        .map((id) => MOCK_PLANS_MAP.get(id))
        .filter((plan): plan is NonNullable<typeof plan> => plan !== undefined),
    };

    this.catalog = this.catalog.map((item) => (item.code === code ? updated : item));
    return of(updated).pipe(delay(MOCK_LATENCY_MS));
  }
}
