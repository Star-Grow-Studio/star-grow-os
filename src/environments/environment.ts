import type { AppConfig } from '@core/config/models/app-config.model';

/**
 * Configuración POR DEFECTO del proyecto.
 *
 * Es un fallback con valores de producción: los entornos reales se inyectan con
 * `fileReplacements` (angular.json) → `environment.development.ts`,
 * `environment.staging.ts` y `environment.production.ts`.
 */
export const environment: AppConfig = {
  appName: 'Star Grow OS',
  version: '0.1.0',
  environment: 'production',
  apiUrl: 'https://api.stargrowos.com/api',
  apiTimeoutMs: 20000,
  logging: {
    level: 'error',
    enableConsole: false,
  },
  features: {
    useMockBackend: false,
  },
  tenant: {
    strategy: 'hostname',
    headerName: 'X-Tenant-Slug',
    defaultSlug: 'demo',
    reservedSubdomains: ['www', 'app', 'api', 'admin', 'staging', 'localhost'],
    baseDomains: ['stargrowos.com'],
    queryParam: 'tenant',
  },
  pwa: {
    enabled: true,
    registrationStrategy: 'registerWhenStable:30000',
  },
};
