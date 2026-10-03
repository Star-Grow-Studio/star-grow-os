import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';

import type { AppConfig } from '@core/config/models/app-config.model';
import { APP_CONFIG } from '@core/config/services/app-config.service';

import { DashboardApi } from './dashboard-api';
import { provideDashboard } from './dashboard.providers';
import { DashboardService } from './dashboard.service';
import { HttpDashboardApi } from './http-dashboard-api.service';
import { MockDashboardApi } from './mock-dashboard-api.service';

/**
 * Configuración mínima para construir los providers del panel sin backend.
 * Sólo cambia el flag que decide entre implementación real y simulada.
 */
function configWith(useMockBackend: boolean): AppConfig {
  return {
    appName: 'Star Grow OS',
    version: '0.0.0-test',
    environment: 'development',
    apiUrl: 'http://localhost:3000/api',
    apiTimeoutMs: 1000,
    logging: { level: 'silent', enableConsole: false },
    features: { useMockBackend },
    tenant: {
      strategy: 'hostname',
      headerName: 'X-Tenant-Slug',
      defaultSlug: 'demo',
      reservedSubdomains: ['www'],
      queryParam: 'tenant',
    },
    pwa: { enabled: false, registrationStrategy: 'registerWhenStable:30000' },
  };
}

/** Construye el panel tal y como lo hacen sus rutas. */
function setup(useMockBackend: boolean): { service: DashboardService; api: DashboardApi } {
  TestBed.configureTestingModule({
    providers: [
      { provide: APP_CONFIG, useValue: configWith(useMockBackend) },
      provideHttpClient(),
      provideDashboard(),
    ],
  });

  return {
    service: TestBed.inject(DashboardService),
    api: TestBed.inject(DashboardApi),
  };
}

/**
 * Estas pruebas cubren el cableado de las rutas del panel: si el estado se
 * dejara de proveer, el error sólo aparecería al abrir la página (NG0201), no
 * al compilar.
 */
describe('provideDashboard', () => {
  it('resuelve el estado del panel además de su puerto de datos', () => {
    const { service } = setup(true);

    expect(service).toBeInstanceOf(DashboardService);
    expect(service.status()).toBe('idle');
  });

  it('usa el backend simulado cuando el flag está activo', () => {
    expect(setup(true).api).toBeInstanceOf(MockDashboardApi);
  });

  it('usa la implementación HTTP cuando el backend simulado está desactivado', () => {
    expect(setup(false).api).toBeInstanceOf(HttpDashboardApi);
  });
});
