// =============================================================================
// Star Grow OS · Configuración de la aplicación
// -----------------------------------------------------------------------------
// Contratos de la configuración central. Los valores concretos por entorno
// viven en `src/environments/` y se seleccionan con `fileReplacements`
// (ver angular.json). El consumo en código se hace siempre a través de
// AppConfigService, nunca leyendo `environment` directamente en features.
// =============================================================================

/** Entornos soportados por la aplicación. */
export type EnvironmentName = 'development' | 'staging' | 'production';

/** Niveles de logging soportados. */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'silent';

/**
 * Estrategias de resolución de tenant soportadas por la plataforma.
 * Ampliar este union + registrar la implementación de `TenantResolver`
 * correspondiente en `core.providers.ts`.
 */
export type TenantResolutionStrategy = 'hostname';

/** Configuración de logging centralizada. */
export interface LoggingConfig {
  /** Nivel mínimo que se emite. */
  readonly level: LogLevel;
  /** Permite silenciar por completo la salida de consola. */
  readonly enableConsole: boolean;
}

/** Feature flags globales de la plataforma (independientes del tenant). */
export interface GlobalFeatureFlags {
  /**
   * Usa implementaciones simuladas de los puertos externos (auth y tenant)
   * mientras el backend NestJS no esté disponible. Nunca activar en producción.
   */
  readonly useMockBackend: boolean;
  /**
   * Permite desacoplar el puerto de autenticación del resto de mocks mientras
   * se conectan progresivamente los módulos reales de la API (`api-stos`).
   */
  readonly useMockAuth?: boolean;
  /**
   * Permite conectar el CRUD de empresas de plataforma (`/platform/tenants`)
   * contra `api-stos` de forma independiente.
   */
  readonly useMockPlatformTenants?: boolean;
  /** Permite leer la configuración pública del tenant (marca, módulos) de `api-stos` de forma independiente. */
  readonly useMockTenant?: boolean;
  /** Permite conectar el CRUD de proyectos (`/projects`) contra `api-stos` de forma independiente. */
  readonly useMockProjects?: boolean;
  /** Permite conectar el panel (`/dashboard`) contra `api-stos` de forma independiente. */
  readonly useMockDashboard?: boolean;
}

/** Configuración de resolución de tenant. */
export interface TenantResolutionConfig {
  readonly strategy: TenantResolutionStrategy;
  /** Cabecera HTTP con la que el frontend comunica el tenant al backend. */
  readonly headerName: string;
  /** Slug usado cuando el host no identifica a ningún tenant (local, dominio raíz). */
  readonly defaultSlug: string;
  /** Subdominios de la plataforma que nunca representan tenants. */
  readonly reservedSubdomains: readonly string[];
  /**
   * Dominios propios bajo los que cada tenant tiene su subdominio
   * (`empresa-a.stargrowos.com`). Si se indican, solo esos hosts identifican un
   * tenant: cualquier otro (`*.vercel.app`, vistas previas) usa la sesión o el
   * slug por defecto. Sin indicar, cualquier host de tres etiquetas cuenta.
   */
  readonly baseDomains?: readonly string[];
  /** Parámetro de query que permite forzar un tenant (herramienta de desarrollo). */
  readonly queryParam: string;
}

/** Configuración del Service Worker / PWA. */
export interface PwaConfig {
  /** Habilita el registro del Service Worker en este entorno. */
  readonly enabled: boolean;
  /** Estrategia de registro (ver `SwRegistrationOptions` de @angular/service-worker). */
  readonly registrationStrategy: string;
}

/** Configuración central e inmutable de la aplicación. */
export interface AppConfig {
  readonly appName: string;
  readonly version: string;
  readonly environment: EnvironmentName;
  /** URL base de la API (NestJS). Todas las peticiones pasan por `apiUrlFor`. */
  readonly apiUrl: string;
  /** Timeout por defecto de las peticiones HTTP en milisegundos. */
  readonly apiTimeoutMs: number;
  readonly logging: LoggingConfig;
  readonly features: GlobalFeatureFlags;
  readonly tenant: TenantResolutionConfig;
  readonly pwa: PwaConfig;
}
