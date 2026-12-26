import type { AppConfig } from '@core/config/models/app-config.model';

/**
 * Entorno de desarrollo local (`ng serve`).
 * Conecta la autenticación contra la API real (`api-stos`) manteniendo simulados
 * los módulos de negocio que aún no existen en el backend.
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
    useMockAuth: false,
    useMockPlatformTenants: false,
    useMockTenant: false,
    useMockProjects: false,
    useMockDashboard: false,
  },
  tenant: {
    strategy: 'hostname',
    headerName: 'X-Tenant-Slug',
    defaultSlug: 'demo',
    reservedSubdomains: ['www', 'app', 'api', 'admin', 'staging', 'localhost'],
    baseDomains: ['localhost'],
    queryParam: 'tenant',
  },
  pwa: {
    // El Service Worker se desactiva en desarrollo para no cachear assets.
    enabled: false,
    registrationStrategy: 'registerWhenStable:30000',
  },
};
