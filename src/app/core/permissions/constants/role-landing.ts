import { UserRole } from '@core/permissions/models/role.model';
import { APP_URLS } from '@shared/constants/route-paths';

/** Inicio asociado a un conjunto de roles. */
interface RoleLanding {
  readonly roles: readonly UserRole[];
  readonly url: string;
}

/**
 * Inicio por rol, en orden de prioridad.
 *
 * Se recorre de arriba abajo y gana la primera coincidencia, de modo que un
 * administrador de plataforma que además administre una empresa entra al área
 * de plataforma (su contexto de trabajo).
 *
 * La usan el post-login, el guard de vistas públicas y la raíz `/`, para que
 * nadie aterrice en un área que no le corresponde.
 */
const ROLE_LANDINGS: readonly RoleLanding[] = [
  { roles: [UserRole.PLATFORM_ADMIN], url: APP_URLS.platform.tenants },
  {
    roles: [UserRole.TENANT_ADMIN, UserRole.OWNER, UserRole.EMPLOYEE],
    url: APP_URLS.app.dashboard,
  },
];

/** Destino cuando el usuario no tiene ningún rol reconocido. */
export const FALLBACK_LANDING_URL = APP_URLS.app.dashboard;

/** Ruta de inicio que corresponde a los roles indicados. */
export function landingUrlForRoles(roles: readonly UserRole[]): string {
  const landing = ROLE_LANDINGS.find((entry) => entry.roles.some((role) => roles.includes(role)));

  return landing?.url ?? FALLBACK_LANDING_URL;
}
