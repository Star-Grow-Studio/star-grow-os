import type { AppConfig } from '@core/config/models/app-config.model';

/** Entorno de producción. No debe contener secretos ni datos simulados. */
export const environment: AppConfig = {
  appName: 'Star Grow OS',
  version: '0.1.0',
  environment: 'production',
  apiUrl: 'https://api-stos.onrender.com/api',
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
