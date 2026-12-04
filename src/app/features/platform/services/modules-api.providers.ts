import { inject, type Provider } from '@angular/core';

import { AppConfigService } from '@core/config/services/app-config.service';

import { HttpModulesApi } from './http-modules-api.service';
import { MockModulesApi } from './mock-modules-api.service';
import { ModulesApi } from './modules-api';

/**
 * Provee el puerto de catálogo de módulos de plataforma.
 */
export function provideModulesApi(): Provider[] {
  return [
    MockModulesApi,
    HttpModulesApi,
    {
      provide: ModulesApi,
      useFactory: () =>
        inject(AppConfigService).useMockPlatformTenants
          ? inject(MockModulesApi)
          : inject(HttpModulesApi),
    },
  ];
}
