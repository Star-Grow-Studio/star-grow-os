import '@angular/compiler';
import { signal, Injector, runInInjectionContext } from '@angular/core';
import { describe, it, expect } from 'vitest';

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

  const customInjector = Injector.create({
    providers: [
      { provide: PermissionService, useValue: permissionStub },
      { provide: TenantService, useValue: tenantStub },
      { provide: TenantNavigationService, useClass: TenantNavigationService },
    ],
  });

  const service = runInInjectionContext(customInjector, () => customInjector.get(TenantNavigationService));

  return {
    service,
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
        Permission.ASSIGNMENT_MANAGE,
        Permission.EVIDENCE_VIEW,
        Permission.EMPLOYEE_VIEW,
        Permission.REPORT_VIEW,
        Permission.SETTINGS_VIEW,
      ],
      ['projects', 'assignments', 'evidence', 'employees', 'reports'],
    );

    expect(service.items().map((item) => item.id)).toEqual([
      'dashboard',
      'projects',
      'assignments',
      'evidence',
      'employees',
      'reports',
      'settings',
    ]);
    const assignmentsItem = service.items().find((i) => i.id === 'assignments');
    expect(assignmentsItem?.children?.map((c) => c.id)).toEqual([
      'assignments-portfolio',
      'assignments-recurrent',
    ]);
    expect(service.items().every((item) => item.icon.length > 0)).toBe(true);
  });

  it('el propietario (Dueño) y el colaborador no ven la pestaña de Tareas Recurrentes', () => {
    const owner = setup(
      UserRole.OWNER,
      [Permission.PROJECT_VIEW, Permission.ASSIGNMENT_VIEW, Permission.REPORT_VIEW],
      ['projects', 'assignments', 'reports'],
    );
    const ownerAssignments = owner.service.items().find((i) => i.id === 'assignments');
    expect(ownerAssignments).toBeDefined();
    expect(ownerAssignments?.children).toBeUndefined();

    const employee = setup(
      UserRole.EMPLOYEE,
      [Permission.ASSIGNMENT_VIEW, Permission.EVIDENCE_VIEW],
      ['assignments', 'evidence'],
    );
    const employeeAssignments = employee.service.items().find((i) => i.id === 'assignments');
    expect(employeeAssignments).toBeDefined();
    expect(employeeAssignments?.children).toBeUndefined();
  });

  it('el colaborador no ve los módulos de gestión ni proyectos', () => {
    const { service } = setup(
      UserRole.EMPLOYEE,
      [
        Permission.PROJECT_VIEW,
        Permission.ASSIGNMENT_VIEW,
        Permission.EVIDENCE_VIEW,
      ],
      ['projects', 'assignments', 'evidence', 'employees', 'reports'],
    );

    expect(service.items().map((item) => item.id)).toEqual([
      'dashboard',
      'assignments',
      'evidence',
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
      'assignments',
      'evidence',
    ]);

    permissionStub.setRole(UserRole.TENANT_ADMIN);

    expect(service.items().map((item) => item.id)).toContain('employees');
  });
});
