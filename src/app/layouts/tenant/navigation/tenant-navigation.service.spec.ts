import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { permissionsFromBackend, type Permission } from '@core/permissions/models/permission.model';
import { PermissionService } from '@core/permissions/services/permission.service';
import type { TenantFeatureKey } from '@core/tenant/models/tenant-features.model';
import { TenantService } from '@core/tenant/services/tenant.service';

import { TenantNavigationService } from './tenant-navigation.service';

const ALL_FEATURES: readonly TenantFeatureKey[] = [
  'projects', 'assignments', 'employees', 'evidence', 'reports', 'requests',
];

/** Permisos con los códigos de la API, como llegan de `GET /me/access`. */
function setup(codes: readonly string[], features: readonly TenantFeatureKey[] = ALL_FEATURES) {
  const permissions = signal<readonly Permission[]>(permissionsFromBackend(codes));
  const enabled = signal(features);
  TestBed.configureTestingModule({
    providers: [
      TenantNavigationService,
      {
        provide: PermissionService,
        useValue: {
          hasAnyPermission: (list: readonly Permission[]) => list.some((p) => permissions().includes(p)),
        },
      },
      {
        provide: TenantService,
        useValue: { isFeatureEnabled: (feature: TenantFeatureKey) => enabled().includes(feature) },
      },
    ],
  });
  const { items } = TestBed.inject(TenantNavigationService);
  return {
    enabled,
    ids: () => items().map((item) => item.id),
    children: (id: string) => items().find((item) => item.id === id)?.children?.map((child) => child.id),
  };
}

const FIELD = ['projects:read', 'assignments:read', 'evidence:read', 'requests:read'];

describe('TenantNavigationService', () => {
  it('quien puede todo ve el menú completo', () => {
    const { ids, children } = setup([
      ...FIELD, 'projects:portfolio', 'projects:create', 'projects:update', 'assignments:create', 'users:read',
      'users:manage-groups', 'reports:read', 'settings:read',
    ]);
    expect(ids()).toEqual([
      'dashboard', 'projects', 'assignments', 'requests', 'evidence', 'employees', 'reports', 'settings',
    ]);
    expect(children('assignments')).toEqual(['assignments-portfolio', 'assignments-recurrent']);
    expect(children('employees')).toEqual(['employees-users', 'employees-groups', 'employees-invitations']);
  });

  it('quien solo ejecuta no ve Proyectos ni la gestión', () => {
    const { ids, children } = setup(FIELD);
    expect(ids()).toEqual(['dashboard', 'assignments', 'requests', 'evidence']);
    expect(children('assignments')).toBeUndefined();
  });

  it('cada acción de Proyectos sale con su permiso', () => {
    expect(setup([...FIELD, 'projects:portfolio']).children('projects')).toEqual(['projects-all', 'projects-areas']);
  });

  it('sin grupos solo queda el panel', () => {
    expect(setup([]).ids()).toEqual(['dashboard']);
  });

  it('Usuarios y permisos está en todos los planes; lo demás depende del plan', () => {
    const { ids, enabled } = setup([...FIELD, 'projects:portfolio', 'users:read', 'reports:read'], ['projects']);
    expect(ids()).toEqual(['dashboard', 'projects', 'employees']);
    enabled.set(['projects', 'reports']);
    expect(ids()).toEqual(['dashboard', 'projects', 'employees', 'reports']);
  });
});
