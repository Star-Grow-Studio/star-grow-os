import { describe, expect, it } from 'vitest';

import {
  buildSessionContextSnapshot,
  decodeJwtPayload,
  isTokenExpiringSoon,
  mapBackendRoleToUserRoles,
} from '@core/auth/utils/auth-mapper';
import { UserRole } from '@core/permissions/models/role.model';

function createJwt(payload: Record<string, unknown>): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  const body = btoa(JSON.stringify(payload))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `${header}.${body}.signature`;
}

describe('auth-mapper', () => {
  it('decodifica el payload JWT y detecta expiración próxima', () => {
    const soonExp = Math.floor(Date.now() / 1000) + 10;
    const futureExp = Math.floor(Date.now() / 1000) + 600;

    const soonToken = createJwt({ sub: 'u1', ctx: 'tenant', exp: soonExp });
    const futureToken = createJwt({ sub: 'u1', ctx: 'tenant', exp: futureExp });

    expect(decodeJwtPayload(soonToken)?.sub).toBe('u1');
    expect(isTokenExpiringSoon(soonToken, 30)).toBe(true);
    expect(isTokenExpiringSoon(futureToken, 30)).toBe(false);
    expect(decodeJwtPayload('invalid')).toBeNull();
  });

  it('mapea roles de api-stos a UserRole del frontend', () => {
    expect(mapBackendRoleToUserRoles('platform', 'super_admin')).toEqual([UserRole.PLATFORM_ADMIN]);
    expect(mapBackendRoleToUserRoles('platform', 'platform_support')).toEqual([
      UserRole.PLATFORM_ADMIN,
    ]);
    expect(mapBackendRoleToUserRoles('tenant', 'tenant_admin')).toEqual([UserRole.TENANT_ADMIN]);
    expect(mapBackendRoleToUserRoles('tenant', 'owner')).toEqual([UserRole.OWNER]);
    expect(mapBackendRoleToUserRoles('tenant', 'seller')).toEqual([UserRole.EMPLOYEE]);
    expect(mapBackendRoleToUserRoles('tenant', 'warehouse')).toEqual([UserRole.EMPLOYEE]);
    expect(mapBackendRoleToUserRoles('none', null)).toEqual([]);
  });

  it('construye la instantánea de contexto desde /me y /me/access', () => {
    const snapshot = buildSessionContextSnapshot(
      {
        id: 'u1',
        email: 'seller@demo.local',
        firstName: 'Vendedor',
        lastName: 'Demo',
        mustChangePassword: false,
        ctx: 'tenant',
        role: { code: 'seller', name: 'Vendedor' },
        tenant: { id: 't1', name: 'Empresa Demo', slug: 'demo' },
      },
      {
        ctx: 'tenant',
        tenantId: 't1',
        permissions: ['sales:access', 'invoices:read'],
        modules: ['sales'],
      },
    );

    expect(snapshot.user.roles).toEqual([UserRole.EMPLOYEE]);
    expect(snapshot.backendPermissions).toEqual(['sales:access', 'invoices:read']);
    expect(snapshot.backendModules).toEqual(['sales']);
    expect(snapshot.tenant?.slug).toBe('demo');
  });
});
