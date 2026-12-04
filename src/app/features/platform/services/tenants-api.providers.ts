import { inject, type Provider } from '@angular/core';

import { AppConfigService } from '@core/config/services/app-config.service';

import { HttpTenantsApi } from './http-tenants-api.service';
import { MockTenantsApi } from './mock-tenants-api.service';
import { TenantsApi } from './tenants-api';

/**
 * Provee el puerto de empresas de la plataforma.
 *
 * Se registra en las rutas de `/platform` para que la instancia se comparta
 * entre lista, ficha y asistente mientras el usuario permanece en el área.
 */
export function provideTenantsApi(): Provider[] {
  return [
    MockTenantsApi,
    HttpTenantsApi,
    {
      provide: TenantsApi,
      useFactory: () =>
        inject(AppConfigService).useMockPlatformTenants
          ? inject(MockTenantsApi)
          : inject(HttpTenantsApi),
    },
  ];
}
