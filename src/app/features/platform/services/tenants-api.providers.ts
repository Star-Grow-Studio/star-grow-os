import { inject, type Provider } from '@angular/core';

import { AppConfigService } from '@core/config/services/app-config.service';

import { HttpTenantsApi } from './http-tenants-api.service';
import { MockTenantsApi } from './mock-tenants-api.service';
import { TenantsApi } from './tenants-api';

/**
 * Provee el puerto de empresas de la plataforma.
 *
 * El puerto vive en la feature (sólo la consume el área de plataforma), pero la
 * decisión real/simulada se centraliza aquí, igual que en `core.providers.ts`:
 * ninguna página elige implementación.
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
        inject(AppConfigService).isEnabled('useMockBackend')
          ? inject(MockTenantsApi)
          : inject(HttpTenantsApi),
    },
  ];
}
