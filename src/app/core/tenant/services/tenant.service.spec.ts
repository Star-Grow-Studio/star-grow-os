import { TestBed } from '@angular/core/testing';
import { of, throwError, type Observable } from 'rxjs';

import { DEFAULT_TENANT_SETTINGS } from '@core/tenant/models/tenant-settings.model';
import { normalizeTenantFeatures } from '@core/tenant/models/tenant-features.model';
import type { TenantBranding } from '@core/tenant/models/tenant-branding.model';
import type { TenantConfig } from '@core/tenant/models/tenant-config.model';
import type { TenantIdentifier } from '@core/tenant/models/tenant-identifier.model';
import type { Tenant } from '@core/tenant/models/tenant.model';
import { TenantGateway } from '@core/tenant/services/tenant-gateway';
import { TenantResolver } from '@core/tenant/services/tenant-resolver';
import { TenantService } from '@core/tenant/services/tenant.service';
import { ThemeService } from '@core/theme/services/theme.service';

const IDENTIFIER: TenantIdentifier = {
  slug: 'empresa-a',
  host: 'empresa-a.stargrowos.com',
  source: 'hostname',
};

const TENANT: Tenant = {
  id: 'tenant-1',
  slug: 'empresa-a',
  name: 'Empresa A',
  status: 'active',
  locale: 'es',
  timezone: 'UTC',
};

const BRANDING: TenantBranding = {
  colors: {
    primary: '#123456',
    secondary: '#654321',
    accent: '#abcdef',
    success: '#16a34a',
    warning: '#d97706',
    danger: '#dc2626',
  },
  borderRadius: '0.5rem',
};

const CONFIG: TenantConfig = {
  tenant: TENANT,
  branding: BRANDING,
  features: normalizeTenantFeatures({ projects: true }),
  settings: DEFAULT_TENANT_SETTINGS,
};

/** Resolutor de tenant controlable desde el test. */
class FakeTenantResolver extends TenantResolver {
  calls = 0;

  constructor(private readonly outcome: TenantIdentifier | Error) {
    super();
  }

  override async resolve(): Promise<TenantIdentifier> {
    this.calls += 1;

    if (this.outcome instanceof Error) {
      throw this.outcome;
    }

    return this.outcome;
  }
}

/** Puerto de configuración de tenant controlable desde el test. */
class FakeTenantGateway extends TenantGateway {
  calls = 0;

  constructor(private readonly outcome: TenantConfig | Error) {
    super();
  }

  override loadConfig(): Observable<TenantConfig> {
    this.calls += 1;

    return this.outcome instanceof Error ? throwError(() => this.outcome) : of(this.outcome);
  }
}

/** Sustituto de ThemeService para verificar la integración sin tocar el DOM. */
class FakeThemeService {
  readonly applied: TenantBranding[] = [];
  resetCalls = 0;

  applyFavicon(): void {}

  applyBranding(branding: TenantBranding): void {
    this.applied.push(branding);
  }

  reset(): void {
    this.resetCalls += 1;
  }
}

describe('TenantService', () => {
  function setup(
    options: {
      readonly identifier?: TenantIdentifier | Error;
      readonly config?: TenantConfig | Error;
    } = {},
  ) {
    const resolver = new FakeTenantResolver(options.identifier ?? IDENTIFIER);
    const gateway = new FakeTenantGateway(options.config ?? CONFIG);
    const theme = new FakeThemeService();

    TestBed.configureTestingModule({
      providers: [
        { provide: TenantResolver, useValue: resolver },
        { provide: TenantGateway, useValue: gateway },
        { provide: ThemeService, useValue: theme },
      ],
    });

    return { service: TestBed.inject(TenantService), resolver, gateway, theme };
  }

  it('empieza sin tenant cargado', () => {
    const { service } = setup();

    expect(service.isLoaded()).toBe(false);
    expect(service.tenant()).toBeNull();
    expect(service.tenantId()).toBeNull();
    expect(service.config()).toBeNull();
  });

  it('resuelve el identificador, carga la configuración y aplica el branding', async () => {
    const { service, resolver, gateway, theme } = setup();

    const tenant = await service.loadTenant();

    expect(resolver.calls).toBe(1);
    expect(gateway.calls).toBe(1);
    expect(tenant).toEqual(TENANT);
    expect(service.isLoaded()).toBe(true);
    expect(service.tenantId()).toBe('tenant-1');
    expect(service.tenantSlug()).toBe('empresa-a');
    expect(service.config()).toEqual(CONFIG);
    expect(theme.applied).toEqual([BRANDING]);
  });

  it('descarta el tenant cargado si la sesión es de otro, para recargar el correcto', async () => {
    const { service, gateway } = setup();
    await service.loadTenant();

    service.setBackendTenant({ id: 'tenant-2', name: 'Empresa B', slug: 'empresa-b' });

    expect(service.isLoaded()).toBe(false);
    await service.loadTenant();
    expect(gateway.calls).toBe(2);
  });

  it('con la sesión del mismo tenant solo actualiza el nombre', async () => {
    const { service, gateway } = setup();
    await service.loadTenant();

    service.setBackendTenant({ id: 'tenant-1', name: 'Empresa A S.A.S.', slug: 'empresa-a' });

    expect(service.isLoaded()).toBe(true);
    expect(service.tenant()?.name).toBe('Empresa A S.A.S.');
    expect(gateway.calls).toBe(1);
  });

  it('expone los módulos habilitados del tenant', async () => {
    const { service } = setup();

    await service.loadTenant();

    expect(service.isFeatureEnabled('projects')).toBe(true);
    expect(service.isFeatureEnabled('reports')).toBe(false);
  });

  it('no vuelve a cargar si el tenant ya está resuelto', async () => {
    const { service, gateway } = setup();

    await service.loadTenant();
    await service.loadTenant();

    expect(gateway.calls).toBe(1);
  });

  it('comparte la carga cuando hay llamadas concurrentes', async () => {
    const { service, gateway } = setup();

    await Promise.all([service.loadTenant(), service.loadTenant(), service.loadTenant()]);

    expect(gateway.calls).toBe(1);
  });

  it('propaga un error normalizado cuando el tenant no está disponible', async () => {
    const { service } = setup({ config: new Error('API caída') });

    await expect(service.loadTenant()).rejects.toMatchObject({ kind: 'tenant-unavailable' });
    expect(service.isLoaded()).toBe(false);
    expect(service.loadStatus()).toBe('error');
    expect(service.error()?.code).toBeUndefined();
  });

  it('setTenant establece la identidad sin configuración completa', () => {
    const { service } = setup();

    service.setTenant(TENANT);

    expect(service.isLoaded()).toBe(true);
    expect(service.tenantSlug()).toBe('empresa-a');
    expect(service.config()).toBeNull();
  });

  it('clearTenant vacía el estado y conserva la marca visible', async () => {
    const { service, theme } = setup();

    await service.loadTenant();
    service.clearTenant();

    expect(service.tenant()).toBeNull();
    expect(service.isLoaded()).toBe(false);
    expect(theme.resetCalls).toBe(0);
  });

  it('permite forzar una recarga con `force`', async () => {
    const { service, gateway } = setup();

    await service.loadTenant();
    await service.loadTenant({ force: true });

    expect(gateway.calls).toBe(2);
  });

  it('setConfig aplica la configuración recibida y notifica al tema', () => {
    const { service, theme } = setup();

    service.setConfig(CONFIG);

    expect(service.config()).toEqual(CONFIG);
    expect(theme.applied).toEqual([BRANDING]);
  });
});
