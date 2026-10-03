import { UserRole } from '@core/permissions/models/role.model';
import { FALLBACK_LANDING_URL, landingUrlForRoles } from './role-landing';

describe('landingUrlForRoles', () => {
  it('lleva al equipo de la plataforma al listado de tenants', () => {
    expect(landingUrlForRoles([UserRole.PLATFORM_ADMIN])).toBe('/platform/tenants');
  });

  it('lleva a los roles del tenant al panel de su empresa', () => {
    expect(landingUrlForRoles([UserRole.TENANT_ADMIN])).toBe('/app/dashboard');
    expect(landingUrlForRoles([UserRole.OWNER])).toBe('/app/dashboard');
    expect(landingUrlForRoles([UserRole.EMPLOYEE])).toBe('/app/dashboard');
  });

  it('prioriza la plataforma cuando el usuario acumula roles', () => {
    const roles = [UserRole.EMPLOYEE, UserRole.PLATFORM_ADMIN];

    expect(landingUrlForRoles(roles)).toBe('/platform/tenants');
  });

  it('usa el destino por defecto cuando no hay roles', () => {
    expect(landingUrlForRoles([])).toBe(FALLBACK_LANDING_URL);
  });
});
