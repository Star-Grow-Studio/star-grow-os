import { inject, type Provider } from '@angular/core';

import { AppConfigService } from '@core/config/services/app-config.service';

import { HttpPlansApi } from './http-plans-api.service';
import { MockPlansApi } from './mock-plans-api.service';
import { PlansApi } from './plans-api';

/**
 * Provee el puerto de planes comerciales de la plataforma.
 */
export function providePlansApi(): Provider[] {
  return [
    MockPlansApi,
    HttpPlansApi,
    {
      provide: PlansApi,
      useFactory: () =>
        inject(AppConfigService).useMockPlatformTenants
          ? inject(MockPlansApi)
          : inject(HttpPlansApi),
    },
  ];
}
