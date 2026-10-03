import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';

import { SessionService } from '@core/auth/services/session.service';
import { landingUrlForRoles } from '@core/permissions/constants/role-landing';
import { APP_URLS, QUERY_PARAMS } from '@shared/constants/route-paths';

/**
 * Protege el área privada: exige sesión vigente.
 *
 * Devuelve un `UrlTree` (no navega) para que la redirección ocurra dentro del
 * ciclo del router y se conserve la URL solicitada en `?redirect=`.
 */
export const authGuard: CanActivateFn = (_route, state) => {
  const session = inject(SessionService);
  const router = inject(Router);

  if (session.isAuthenticated()) {
    return true;
  }

  return router.createUrlTree([APP_URLS.auth.login], {
    queryParams: { [QUERY_PARAMS.redirect]: state.url },
  });
};

/**
 * Protege las vistas públicas de autenticación: si ya hay sesión, lleva al
 * usuario al inicio de su rol en lugar de mostrar el login.
 */
export const guestGuard: CanActivateFn = () => {
  const session = inject(SessionService);
  const router = inject(Router);

  return session.isAuthenticated()
    ? router.createUrlTree([landingUrlForRoles(session.roles())])
    : true;
};

/**
 * Resuelve la raíz `/`: cada rol aterriza en su área y una visita sin sesión
 * pasa por el login (que después devuelve al usuario a su propio inicio).
 *
 * Es un guard y no un `redirectTo` fijo porque el destino depende de la sesión,
 * y el router no permite combinar `redirectTo` con guards.
 */
export const homeGuard: CanActivateFn = () => {
  const session = inject(SessionService);
  const router = inject(Router);

  return session.isAuthenticated()
    ? router.createUrlTree([landingUrlForRoles(session.roles())])
    : router.createUrlTree([APP_URLS.auth.login]);
};

