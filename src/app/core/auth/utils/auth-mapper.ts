import type {
  AuthSessionContextSnapshot,
  ContextOption,
  MeAccessResponse,
  MeResponse,
  SessionContext,
} from '@core/auth/models/session.model';
import type { User } from '@core/auth/models/user.model';
import { permissionsFromBackend } from '@core/permissions/models/permission.model';
import { UserRole } from '@core/permissions/models/role.model';

/** Claims esperados dentro del JWT emitido por `api-stos`. */
export interface DecodedJwtPayload {
  readonly sub?: string;
  readonly ctx?: SessionContext;
  readonly tid?: string;
  readonly sid?: string;
  readonly mcp?: boolean;
  readonly exp?: number;
  readonly iat?: number;
}

/**
 * Decodifica el payload de un JWT para UX (expiración, contexto).
 * Nunca se usa para tomar decisiones de seguridad: la autoridad es el backend.
 */
export function decodeJwtPayload(token: string | null | undefined): DecodedJwtPayload | null {
  if (!token) {
    return null;
  }

  const parts = token.split('.');
  if (parts.length !== 3 || !parts[1]) {
    return null;
  }

  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const json = atob(padded);
    return JSON.parse(json) as DecodedJwtPayload;
  } catch {
    return null;
  }
}

/** Devuelve la fecha de expiración ISO a partir del claim `exp` del JWT, si existe. */
export function jwtExpirationIso(token: string | null | undefined): string | null {
  const payload = decodeJwtPayload(token);
  if (typeof payload?.exp !== 'number' || payload.exp <= 0) {
    return null;
  }

  return new Date(payload.exp * 1000).toISOString();
}

/** Comprueba si el JWT ya expiró o está por expirar dentro de `thresholdSeconds`. */
export function isTokenExpiringSoon(
  token: string | null | undefined,
  thresholdSeconds = 30,
): boolean {
  const payload = decodeJwtPayload(token);
  if (typeof payload?.exp !== 'number') {
    return false;
  }

  return payload.exp * 1000 <= Date.now() + thresholdSeconds * 1000;
}

/** Traduce el contexto y rol de `api-stos` a los roles base del frontend. */
export function mapBackendRoleToUserRoles(
  ctx: SessionContext,
  roleCode?: string | null,
): readonly UserRole[] {
  if (ctx === 'platform') {
    return [UserRole.PLATFORM_ADMIN];
  }

  if (ctx !== 'tenant') {
    return [];
  }

  switch (roleCode) {
    case 'tenant_admin':
      return [UserRole.TENANT_ADMIN];
    case 'owner':
      return [UserRole.OWNER];
    default:
      return roleCode ? [UserRole.EMPLOYEE] : [];
  }
}

/** Construye el `User` de la UI combinando `GET /me` y `GET /me/access`. */
export function buildUserFromMe(me: MeResponse, access: MeAccessResponse | null): User {
  return {
    id: me.id,
    email: me.email,
    firstName: me.firstName,
    lastName: me.lastName,
    avatarUrl: me.avatarUrl ?? undefined,
    roles: mapBackendRoleToUserRoles(me.ctx, me.role?.code),
    permissions: permissionsFromBackend(access?.permissions ?? []),
  };
}

/** Construye una instantánea completa de contexto a partir de `GET /me` y `/me/access`. */
export function buildSessionContextSnapshot(
  me: MeResponse,
  access: MeAccessResponse | null,
): AuthSessionContextSnapshot {
  return {
    user: buildUserFromMe(me, access),
    ctx: me.ctx,
    mustChangePassword: me.mustChangePassword,
    backendRole: me.role,
    tenant: me.tenant,
    backendPermissions: access?.permissions ?? [],
    backendModules: access?.modules ?? [],
  };
}

/** Deriva el `ContextOption` activo a partir de `GET /me`. */
export function contextOptionFromMe(me: MeResponse): ContextOption | null {
  if (me.ctx === 'platform') {
    return { type: 'platform' };
  }
  if (me.ctx === 'tenant' && me.tenant) {
    return {
      type: 'tenant',
      tenantId: me.tenant.id,
      name: me.tenant.name,
      slug: me.tenant.slug,
    };
  }
  return null;
}
