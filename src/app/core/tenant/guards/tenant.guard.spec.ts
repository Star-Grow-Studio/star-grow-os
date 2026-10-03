import { TestBed } from '@angular/core/testing';
import {
  Router,
  UrlTree,
  type ActivatedRouteSnapshot,
  type RouterStateSnapshot,
} from '@angular/router';

import { tenantGuard } from '@core/tenant/guards/tenant.guard';
import type { Tenant } from '@core/tenant/models/tenant.model';
import { TenantService } from '@core/tenant/services/tenant.service';

const TENANT: Tenant = {
  id: 'tenant-1',
  slug: 'empresa-a',
  name: 'Empresa A',
  status: 'active',
  locale: 'es',
  timezone: 'UTC',
};

/** Contexto de tenant controlable desde el test. */
class FakeTenantService {
  loaded = false;
  failing = false;
  loadCalls = 0;

  isLoaded(): boolean {
    return this.loaded;
  }

  async loadTenant(): Promise<Tenant> {
    this.loadCalls += 1;

    if (this.failing) {
      throw new Error('tenant no disponible');
    }

    this.loaded = true;

    return TENANT;
  }
}

const routerStub = {
  url: '/app/dashboard',
  createUrlTree: (): UrlTree => new UrlTree(),
};

const ROUTE = {} as ActivatedRouteSnapshot;
const STATE = { url: '/app/dashboard' } as RouterStateSnapshot;

describe('tenantGuard', () => {
  let tenantService: FakeTenantService;

  beforeEach(() => {
    tenantService = new FakeTenantService();

    TestBed.configureTestingModule({
      providers: [
        { provide: TenantService, useValue: tenantService },
        { provide: Router, useValue: routerStub },
      ],
    });
  });

  it('permite el acceso si el tenant ya está cargado', async () => {
    tenantService.loaded = true;

    const result = await TestBed.runInInjectionContext(() => tenantGuard(ROUTE, STATE));

    expect(result).toBe(true);
    expect(tenantService.loadCalls).toBe(0);
  });

  it('carga el tenant cuando todavía no está disponible', async () => {
    const result = await TestBed.runInInjectionContext(() => tenantGuard(ROUTE, STATE));

    expect(result).toBe(true);
    expect(tenantService.loadCalls).toBe(1);
  });

  it('redirige a la vista informativa si el tenant falla', async () => {
    tenantService.failing = true;

    const result = await TestBed.runInInjectionContext(() => tenantGuard(ROUTE, STATE));

    expect(result).toBeInstanceOf(UrlTree);
    expect(tenantService.loadCalls).toBe(1);
  });
});
