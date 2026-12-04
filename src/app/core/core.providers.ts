import { ErrorHandler, provideAppInitializer, inject } from '@angular/core';
import { TitleStrategy } from '@angular/router';
import type { EnvironmentProviders, Provider } from '@angular/core';

import { AuthApi } from '@core/auth/services/auth-api';
import { AuthService } from '@core/auth/services/auth.service';
import { HttpAuthApi } from '@core/auth/services/http-auth-api.service';
import { MockAuthApi } from '@core/auth/mocks/mock-auth-api.service';
import type { AppConfig } from '@core/config/models/app-config.model';
import { APP_CONFIG } from '@core/config/services/app-config.service';
import { GlobalErrorHandlerService } from '@core/error-handler/services/global-error-handler.service';
import { HttpNotificationFeedApi } from '@core/notifications/services/http-notification-feed-api.service';
import { MockNotificationFeedApi } from '@core/notifications/mocks/mock-notification-feed-api.service';
import { NotificationFeedApi } from '@core/notifications/services/notification-feed-api';
import { BrandedTitleStrategy } from '@core/tenant/services/branded-title.strategy';
import { HostnameTenantResolver } from '@core/tenant/services/hostname-tenant-resolver';
import { HttpTenantGateway } from '@core/tenant/services/http-tenant-gateway';
import { MockTenantGateway } from '@core/tenant/mocks/mock-tenant-gateway';
import { TenantGateway } from '@core/tenant/services/tenant-gateway';
import { TenantResolver } from '@core/tenant/services/tenant-resolver';

/**
 * Providers de infraestructura global de Star Grow OS.
 *
 * Es el único lugar donde se decide qué implementación de cada puerto se usa
 * según la configuración del entorno. Las features nunca eligen implementación.
 */
export function provideCore(config: AppConfig): (Provider | EnvironmentProviders)[] {
  const useMockAuth = config.features.useMockAuth ?? config.features.useMockBackend;

  return [
    { provide: APP_CONFIG, useValue: config },
    { provide: ErrorHandler, useClass: GlobalErrorHandlerService },
    { provide: TitleStrategy, useClass: BrandedTitleStrategy },

    // Restaura y revalida la sesión persistida antes de que arranque el router.
    provideAppInitializer(() => inject(AuthService).initializeSession()),

    // Estrategia de resolución del tenant (por ahora sólo hostname).
    { provide: TenantResolver, useClass: HostnameTenantResolver },

    // Puertos externos: reales o simulados según el entorno.
    config.features.useMockBackend
      ? { provide: TenantGateway, useClass: MockTenantGateway }
      : { provide: TenantGateway, useClass: HttpTenantGateway },
    useMockAuth
      ? { provide: AuthApi, useClass: MockAuthApi }
      : { provide: AuthApi, useClass: HttpAuthApi },
    config.features.useMockBackend
      ? { provide: NotificationFeedApi, useClass: MockNotificationFeedApi }
      : { provide: NotificationFeedApi, useClass: HttpNotificationFeedApi },
  ];
}
