import { inject, type Provider } from '@angular/core';

import { AppConfigService } from '@core/config/services/app-config.service';

import { DashboardApi } from './dashboard-api';
import { DashboardService } from './dashboard.service';
import { HttpDashboardApi } from './http-dashboard-api.service';
import { MockDashboardApi } from './mock-dashboard-api.service';

/**
 * Provee el panel: su estado y su puerto de datos.
 *
 * Se registra en las rutas del panel, y no en `core`, para que el estado se
 * comparta entre la página y sus componentes y se libere al salir del área, sin
 * contaminar la sesión del resto de módulos.
 *
 * La elección real/simulada se centraliza aquí, igual que en `core.providers.ts`:
 * ninguna página elige implementación.
 */
export function provideDashboard(): Provider[] {
  return [
    DashboardService,
    MockDashboardApi,
    HttpDashboardApi,
    {
      provide: DashboardApi,
      useFactory: () =>
        inject(AppConfigService).isEnabled('useMockBackend')
          ? inject(MockDashboardApi)
          : inject(HttpDashboardApi),
    },
  ];
}

