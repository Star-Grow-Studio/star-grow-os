import '@angular/compiler';
import { Injector, runInInjectionContext, signal } from '@angular/core';
import {
  Router,
  UrlTree,
  type ActivatedRouteSnapshot,
  type CanActivateFn,
  type RouterStateSnapshot,
} from '@angular/router';
import { describe, it, expect, beforeEach } from 'vitest';

import { permissionsForRole } from '@core/permissions/constants/role-permissions';
import { Permission } from '@core/permissions/models/permission.model';
import { UserRole } from '@core/permissions/models/role.model';
import { PermissionService } from '@core/permissions/services/permission.service';
import { APP_URLS } from '@shared/constants/route-paths';
import { ASSIGNMENTS_ROUTES } from './routes';

const ROUTE = {} as ActivatedRouteSnapshot;
const STATE = { url: APP_URLS.app.recurrentTasks } as RouterStateSnapshot;

describe('ASSIGNMENTS_ROUTES — segregación de Tareas Recurrentes', () => {
  const roles = signal<readonly UserRole[]>([]);
  const permissions = signal<readonly Permission[]>([]);
  let injector: Injector;

  beforeEach(() => {
    roles.set([]);
    permissions.set([]);

    injector = Injector.create({
      providers: [
        {
          provide: Router,
          useValue: {
            createUrlTree: (commands: string[]) => ({
              toString: () => commands.join('/'),
            }),
          },
        },
        {
          provide: PermissionService,
          useValue: {
            roles: roles.asReadonly(),
            permissions: permissions.asReadonly(),
            hasAnyRole: (expected: readonly UserRole[]) =>
              expected.some((r) => roles().includes(r)),
            hasAllPermissions: (required: readonly Permission[]) =>
              required.every((p) => permissions().includes(p)),
          },
        },
      ],
    });
  });

  function evaluateRecurrentGuards(): boolean {
    const recurrentRoute = ASSIGNMENTS_ROUTES.find((r) => r.path === 'recurrent');
    expect(recurrentRoute).toBeDefined();

    const guards = (recurrentRoute?.canActivate ?? []) as CanActivateFn[];
    expect(guards.length).toBeGreaterThanOrEqual(2);

    return guards.every((guard) => {
      const result = runInInjectionContext(injector, () => guard(ROUTE, STATE));
      if (result && typeof result === 'object' && 'toString' in result) {
        expect(result.toString()).toBe(APP_URLS.forbidden);
        return false;
      }
      return result === true;
    });
  }

  it('declara la ruta "recurrent" antes del segmento dinámico ":id"', () => {
    const recurrentIdx = ASSIGNMENTS_ROUTES.findIndex((r) => r.path === 'recurrent');
    const detailIdx = ASSIGNMENTS_ROUTES.findIndex((r) => r.path === ':id');

    expect(recurrentIdx).toBeGreaterThanOrEqual(0);
    expect(detailIdx).toBeGreaterThan(recurrentIdx);
  });

  it('permite el acceso directo al rol Asignador (TENANT_ADMIN con assignment:manage)', () => {
    roles.set([UserRole.TENANT_ADMIN]);
    permissions.set(permissionsForRole(UserRole.TENANT_ADMIN));

    expect(evaluateRecurrentGuards()).toBe(true);
  });

  it('bloquea el acceso directo para Empleado, Dueño del proyecto y Plataforma', () => {
    for (const forbiddenRole of [
      UserRole.EMPLOYEE,
      UserRole.OWNER,
      UserRole.PLATFORM_ADMIN,
    ]) {
      roles.set([forbiddenRole]);
      permissions.set(permissionsForRole(forbiddenRole));

      expect(evaluateRecurrentGuards()).toBe(false);
    }
  });
});
