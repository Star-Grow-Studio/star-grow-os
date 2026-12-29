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

import { Permission } from '@core/permissions/models/permission.model';
import { PermissionService } from '@core/permissions/services/permission.service';
import { APP_URLS } from '@shared/constants/route-paths';
import { ASSIGNMENTS_ROUTES } from './routes';

const ROUTE = {} as ActivatedRouteSnapshot;
const STATE = { url: APP_URLS.app.recurrentTasks } as RouterStateSnapshot;

describe('ASSIGNMENTS_ROUTES — segregación de Tareas programadas', () => {
  const permissions = signal<readonly Permission[]>([]);
  let injector: Injector;

  beforeEach(() => {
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
            permissions: permissions.asReadonly(),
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
    expect(guards.length).toBeGreaterThan(0);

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

  it('permite el acceso directo a quien puede crear asignaciones, sin importar su rol', () => {
    permissions.set([Permission.ASSIGNMENT_MANAGE]);

    expect(evaluateRecurrentGuards()).toBe(true);
  });

  it('bloquea el acceso directo a quien no puede crear asignaciones', () => {
    const others = Object.values(Permission).filter((p) => p !== Permission.ASSIGNMENT_MANAGE);
    for (const granted of [[], [Permission.ASSIGNMENT_VIEW], others]) {
      permissions.set(granted);
      expect(evaluateRecurrentGuards()).toBe(false);
    }
  });
});
