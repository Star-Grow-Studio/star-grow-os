import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  provideRouter,
  UrlTree,
  type ActivatedRouteSnapshot,
  type CanActivateFn,
  type RouterStateSnapshot,
} from '@angular/router';

import { authGuard, guestGuard, homeGuard } from '@core/auth/guards/auth.guard';
import { SessionService } from '@core/auth/services/session.service';
import { UserRole } from '@core/permissions/models/role.model';
import { QUERY_PARAMS } from '@shared/constants/route-paths';

/** Sesión controlable desde el test. */
class FakeSessionService {
  authenticated = false;
  readonly roles = signal<readonly UserRole[]>([]);
  readonly mustChange = signal(false);
  readonly context = signal<'none' | 'platform' | 'tenant'>('tenant');

  isAuthenticated(): boolean {
    return this.authenticated;
  }

  mustChangePassword(): boolean {
    return this.mustChange();
  }

  ctx(): 'none' | 'platform' | 'tenant' {
    return this.context();
  }
}

/** Argumentos de guard: en tests basta con la URL de destino. */
const ROUTE = {} as ActivatedRouteSnapshot;
const STATE = { url: '/app/projects' } as RouterStateSnapshot;

/** Ejecuta un guard funcional en el contexto de inyección del TestBed. */
function runGuard(guard: CanActivateFn): unknown {
  return TestBed.runInInjectionContext(() => guard(ROUTE, STATE));
}

/** Confirma que el guard redirigió y devuelve la URL destino. */
function redirectedTo(result: unknown): string {
  expect(result).toBeInstanceOf(UrlTree);

  return (result as UrlTree).toString();
}

describe('guards de navegación', () => {
  let session: FakeSessionService;

  beforeEach(() => {
    session = new FakeSessionService();

    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: SessionService, useValue: session }],
    });
  });

  describe('authGuard', () => {
    it('permite el acceso con sesión vigente', () => {
      session.authenticated = true;

      expect(runGuard(authGuard)).toBe(true);
    });

    it('redirige al login conservando la URL solicitada', () => {
      const result = runGuard(authGuard);

      expect(result).toBeInstanceOf(UrlTree);
      expect((result as UrlTree).queryParams[QUERY_PARAMS.redirect]).toBe('/app/projects');
    });

    it('redirige a cambio de contraseña cuando mustChangePassword es true', () => {
      session.authenticated = true;
      session.mustChange.set(true);

      expect(redirectedTo(runGuard(authGuard))).toBe('/auth/change-password');
    });

    it('redirige a selección de contexto cuando ctx es none', () => {
      session.authenticated = true;
      session.context.set('none');

      expect(redirectedTo(runGuard(authGuard))).toBe('/auth/select-context');
    });
  });

  describe('guestGuard', () => {
    it('permite ver el login sin sesión', () => {
      expect(runGuard(guestGuard)).toBe(true);
    });

    it('lleva a la plataforma al administrador de plataforma', () => {
      session.authenticated = true;
      session.roles.set([UserRole.PLATFORM_ADMIN]);

      expect(redirectedTo(runGuard(guestGuard))).toBe('/platform/tenants');
    });

    it('lleva al panel de su empresa a los roles del tenant', () => {
      session.authenticated = true;
      session.roles.set([UserRole.EMPLOYEE]);

      expect(redirectedTo(runGuard(guestGuard))).toBe('/app/dashboard');
    });
  });

  describe('homeGuard', () => {
    it('manda al login cuando no hay sesión', () => {
      expect(redirectedTo(runGuard(homeGuard))).toBe('/auth/login');
    });

    it('manda al listado de tenants al administrador de plataforma', () => {
      session.authenticated = true;
      session.roles.set([UserRole.PLATFORM_ADMIN]);

      expect(redirectedTo(runGuard(homeGuard))).toBe('/platform/tenants');
    });

    it('manda al panel de la empresa a los roles del tenant', () => {
      session.authenticated = true;
      session.roles.set([UserRole.TENANT_ADMIN]);

      expect(redirectedTo(runGuard(homeGuard))).toBe('/app/dashboard');
    });
  });
});
