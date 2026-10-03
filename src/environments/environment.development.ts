import type { AppConfig } from '@core/config/models/app-config.model';

/**
 * Entorno de desarrollo local (`ng serve`).
 * Usa el backend simulado para poder validar la arquitectura sin API.
 */
export const environment: AppConfig = {
  appName: 'Star Grow OS',
  version: '0.1.0-dev',
  environment: 'development',
  apiUrl: 'http://localhost:3000/api',
  apiTimeoutMs: 15000,
  logging: {
    level: 'debug',
    enableConsole: true,
  },
  features: {
    useMockBackend: true,
  },
  tenant: {
    strategy: 'hostname',
    headerName: 'X-Tenant-Slug',
    defaultSlug: 'demo',
    reservedSubdomains: ['www', 'app', 'api', 'admin', 'staging', 'localhost'],
    queryParam: 'tenant',
  },
  pwa: {
    // El Service Worker se desactiva en desarrollo para no cachear assets.
    enabled: false,
    registrationStrategy: 'registerWhenStable:30000',
  },
};
