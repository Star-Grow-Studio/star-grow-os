import type { AppConfig } from '@core/config/models/app-config.model';

/** Entorno de staging (preproducción con API real). */
export const environment: AppConfig = {
  appName: 'Star Grow OS',
  version: '0.1.0',
  environment: 'staging',
  apiUrl: 'https://api.staging.stargrowos.com/api',
  apiTimeoutMs: 20000,
  logging: {
    level: 'warn',
    enableConsole: true,
  },
  features: {
    useMockBackend: false,
  },
  tenant: {
    strategy: 'hostname',
    headerName: 'X-Tenant-Slug',
    defaultSlug: 'demo',
    reservedSubdomains: ['www', 'app', 'api', 'admin', 'staging', 'localhost'],
    baseDomains: ['staging.stargrowos.com'],
    queryParam: 'tenant',
  },
  pwa: {
    enabled: true,
    registrationStrategy: 'registerWhenStable:30000',
  },
};
