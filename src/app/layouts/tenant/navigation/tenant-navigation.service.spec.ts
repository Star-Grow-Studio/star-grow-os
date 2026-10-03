import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { Permission } from '@core/permissions/models/permission.model';
import { UserRole } from '@core/permissions/models/role.model';
import { PermissionService } from '@core/permissions/services/permission.service';
import type { TenantFeatureKey } from '@core/tenant/models/tenant-features.model';
import { TenantService } from '@core/tenant/services/tenant.service';

import { TenantNavigationService } from './tenant-navigation.service';

/** Servicio de permisos simulado: rol y permisos controlables desde el test. */
function stubPermissions(role: UserRole | null) {
  const primaryRole = signal<UserRole | null>(role);
  const permissions = signal<readonly Permission[]>([]);

  return {
    primaryRole: primaryRole.asReadonly(),
    hasAnyPermission: (required: readonly Permission[]) =>
      required.some((permission) => permissions().includes(permission)),
    setPermissions: (next: readonly Permission[]) => permissions.set(next),
    setRole: (next: UserRole | null) => primaryRole.set(next),
  };
}

/** Servicio de tenant simulado: módulos contratados controlables desde el test. */
function stubTenant(features: readonly TenantFeatureKey[]) {
  const enabled = signal<readonly TenantFeatureKey[]>(features);

  return {
    isFeatureEnabled: (feature: TenantFeatureKey) => enabled().includes(feature),
    setFeatures: (next: readonly TenantFeatureKey[]) => enabled.set(next),
  };
}

function setup(
  role: UserRole | null,
  permissions: readonly Permission[],
  features: readonly TenantFeatureKey[],
) {
  const permissionStub = stubPermissions(role);
  const tenantStub = stubTenant(features);

  permissionStub.setPermissions(permissions);

  TestBed.configureTestingModule({
    providers: [
      TenantNavigationService,
      { provide: PermissionService, useValue: permissionStub },
      { provide: TenantService, useValue: tenantStub },
    ],
  });

  return {
    service: TestBed.inject(TenantNavigationService),
    permissionStub,
    tenantStub,
  };
}

describe('TenantNavigationService', () => {
  it('el administrador ve la navegación completa con sus iconos', () => {
    const { service } = setup(
      UserRole.TENANT_ADMIN,
      [
        Permission.PROJECT_VIEW,
        Permission.ASSIGNMENT_VIEW,
        Permission.EVIDENCE_VIEW,
        Permission.EMPLOYEE_VIEW,
        Permission.REPORT_VIEW,
        Permission.FEEDBACK_VIEW,
        Permission.SETTINGS_VIEW,
      ],
      ['projects', 'assignments', 'evidence', 'employees', 'reports', 'feedback'],
    );

    expect(service.items().map((item) => item.id)).toEqual([
      'dashboard',
      'projects',
      'assignments',
      'evidence',
      'employees',
      'reports',
      'feedback',
      'settings',
    ]);
    expect(service.items().every((item) => item.icon.length > 0)).toBe(true);
  });

  it('el colaborador no ve los módulos de gestión', () => {
    const { service } = setup(
      UserRole.EMPLOYEE,
      [
        Permission.PROJECT_VIEW,
        Permission.ASSIGNMENT_VIEW,
        Permission.EVIDENCE_VIEW,
        Permission.FEEDBACK_VIEW,
      ],
      ['projects', 'assignments', 'evidence', 'employees', 'reports', 'feedback'],
    );

    expect(service.items().map((item) => item.id)).toEqual([
      'dashboard',
      'projects',
      'assignments',
      'evidence',
      'feedback',
    ]);
  });

  it('oculta los módulos que el tenant no tiene contratados', () => {
    const { service } = setup(
      UserRole.TENANT_ADMIN,
      [
        Permission.PROJECT_VIEW,
        Permission.ASSIGNMENT_VIEW,
        Permission.EVIDENCE_VIEW,
        Permission.REPORT_VIEW,
      ],
      ['projects'],
    );

    expect(service.items().map((item) => item.id)).toEqual(['dashboard', 'projects']);
  });

  it('reacciona a los cambios de módulos del tenant', () => {
    const { service, tenantStub } = setup(
      UserRole.TENANT_ADMIN,
      [Permission.PROJECT_VIEW, Permission.REPORT_VIEW],
      ['projects'],
    );

    expect(service.items().map((item) => item.id)).toEqual(['dashboard', 'projects']);

    tenantStub.setFeatures(['projects', 'reports']);

    expect(service.items().map((item) => item.id)).toEqual(['dashboard', 'projects', 'reports']);
  });

  it('sin rol asignado aplica la navegación de colaborador como respaldo', () => {
    const { service, permissionStub } = setup(
      null,
      [
        Permission.PROJECT_VIEW,
        Permission.ASSIGNMENT_VIEW,
        Permission.EVIDENCE_VIEW,
        Permission.EMPLOYEE_VIEW,
      ],
      ['projects', 'assignments', 'evidence', 'employees'],
    );

    expect(service.items().map((item) => item.id)).toEqual([
      'dashboard',
      'projects',
      'assignments',
      'evidence',
    ]);

    permissionStub.setRole(UserRole.TENANT_ADMIN);

    expect(service.items().map((item) => item.id)).toContain('employees');
  });
});
