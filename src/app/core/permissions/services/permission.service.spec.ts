import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { SessionService } from '@core/auth/services/session.service';
import { permissionsForRole } from '@core/permissions/constants/role-permissions';
import { Permission } from '@core/permissions/models/permission.model';
import { UserRole } from '@core/permissions/models/role.model';
import { PermissionService } from '@core/permissions/services/permission.service';

/** Sesión simulada con señales reales para verificar la derivación de permisos. */
function setup(roles: readonly UserRole[], explicitPermissions: readonly Permission[] = []) {
  const rolesSignal = signal<readonly UserRole[]>(roles);
  const permissionsSignal = signal<readonly Permission[]>(explicitPermissions);

  TestBed.configureTestingModule({
    providers: [
      {
        provide: SessionService,
        useValue: {
          roles: rolesSignal.asReadonly(),
          permissions: permissionsSignal.asReadonly(),
        },
      },
    ],
  });

  return { service: TestBed.inject(PermissionService), rolesSignal, permissionsSignal };
}

describe('PermissionService', () => {
  it('deriva los permisos del rol cuando la API no los envía', () => {
    const { service } = setup([UserRole.EMPLOYEE]);

    expect(service.permissions()).toEqual(permissionsForRole(UserRole.EMPLOYEE));
    expect(service.hasAllPermissions([Permission.EVIDENCE_MANAGE])).toBe(true);
    expect(service.hasAnyPermission([Permission.EMPLOYEE_MANAGE])).toBe(false);
  });

  it('prioriza los permisos explícitos del usuario', () => {
    const { service } = setup([UserRole.EMPLOYEE], [Permission.REPORT_VIEW]);

    expect(service.hasAllPermissions([Permission.REPORT_VIEW])).toBe(true);
    expect(service.hasAnyPermission([Permission.EVIDENCE_MANAGE])).toBe(false);
  });

  it('determina el rol principal según la prioridad', () => {
    const { service } = setup([UserRole.EMPLOYEE, UserRole.TENANT_ADMIN]);

    expect(service.primaryRole()).toBe(UserRole.TENANT_ADMIN);
  });

  it('sin roles no hay rol principal ni permisos', () => {
    const { service } = setup([]);

    expect(service.primaryRole()).toBeNull();
    expect(service.permissions()).toEqual([]);
  });

  it('evalúa roles y condición de administrador de plataforma', () => {
    const { service } = setup([UserRole.OWNER]);

    expect(service.hasAnyRole([UserRole.PLATFORM_ADMIN, UserRole.OWNER])).toBe(true);
    expect(service.hasAnyRole([UserRole.PLATFORM_ADMIN])).toBe(false);
    expect(service.isPlatformAdmin()).toBe(false);
  });

  it('reacciona a cambios en la sesión', () => {
    const { service, rolesSignal } = setup([UserRole.EMPLOYEE]);

    expect(service.isPlatformAdmin()).toBe(false);

    rolesSignal.set([UserRole.PLATFORM_ADMIN]);

    expect(service.isPlatformAdmin()).toBe(true);
  });
});
