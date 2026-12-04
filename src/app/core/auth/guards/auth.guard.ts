import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';

import { SessionService } from '@core/auth/services/session.service';
import { landingUrlForRoles } from '@core/permissions/constants/role-landing';
import { APP_URLS, QUERY_PARAMS } from '@shared/constants/route-paths';

/**
 * Protege el área privada: exige sesión vigente, contraseña actualizada y
 * un contexto operativo seleccionado (`platform` o `tenant`).
 */
export const authGuard: CanActivateFn = (_route, state) => {
  const session = inject(SessionService);
  const router = inject(Router);

  if (!session.isAuthenticated()) {
    return router.createUrlTree([APP_URLS.auth.login], {
      queryParams: { [QUERY_PARAMS.redirect]: state.url },
    });
  }

  if (typeof session.mustChangePassword === 'function' && session.mustChangePassword()) {
    return router.createUrlTree([APP_URLS.auth.changePassword]);
  }

  if (typeof session.ctx === 'function' && session.ctx() === 'none') {
    return router.createUrlTree([APP_URLS.auth.selectContext]);
  }

  return true;
};

/**
 * Protege vistas públicas de autenticación (`login`, `forgot-password`):
 * si ya hay sesión, redirige al paso pendiente (cambio de clave / selección
 * de contexto) o al inicio del rol.
 */
export const guestGuard: CanActivateFn = () => {
  const session = inject(SessionService);
  const router = inject(Router);

  if (!session.isAuthenticated()) {
    return true;
  }

  return router.createUrlTree([resolveAuthenticatedDestination(session)]);
};

/**
 * Exige estar autenticado para completar pasos intermedios de `/auth`
 * (`select-context`, `change-password`).
 */
export const pendingAuthGuard: CanActivateFn = () => {
  const session = inject(SessionService);
  const router = inject(Router);

  return session.isAuthenticated() ? true : router.createUrlTree([APP_URLS.auth.login]);
};

/**
 * Resuelve la raíz `/`: si no hay sesión va al login; si hay pasos pendientes
 * redirige a ellos; si está lista, aterriza en el área del rol.
 */
export const homeGuard: CanActivateFn = () => {
  const session = inject(SessionService);
  const router = inject(Router);

  if (!session.isAuthenticated()) {
    return router.createUrlTree([APP_URLS.auth.login]);
  }

  return router.createUrlTree([resolveAuthenticatedDestination(session)]);
};

function resolveAuthenticatedDestination(session: SessionService): string {
  if (typeof session.mustChangePassword === 'function' && session.mustChangePassword()) {
    return APP_URLS.auth.changePassword;
  }

  if (typeof session.ctx === 'function' && session.ctx() === 'none') {
    return APP_URLS.auth.selectContext;
  }

  return landingUrlForRoles(session.roles());
}
