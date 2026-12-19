import { InjectionToken, Injectable, inject } from '@angular/core';

import type { AppConfig, EnvironmentName, GlobalFeatureFlags } from '@core/config/models/app-config.model';

/**
 * Token de inyección de la configuración de la aplicación.
 * Se provee una única vez en `core.providers.ts` a partir del entorno activo.
 */
export const APP_CONFIG = new InjectionToken<AppConfig>('APP_CONFIG');

/**
 * Fachada de solo lectura sobre la configuración de la aplicación.
 * Evita que features y layouts dependan directamente de `environments/`.
 */
@Injectable({ providedIn: 'root' })
export class AppConfigService {
  private readonly config = inject(APP_CONFIG);

  /** Configuración completa (inmutable). */
  get value(): AppConfig {
    return this.config;
  }

  get appName(): string {
    return this.config.appName;
  }

  get environment(): EnvironmentName {
    return this.config.environment;
  }

  get isProduction(): boolean {
    return this.config.environment === 'production';
  }

  /** Nivel de logging configurado para el entorno activo. */
  get logging(): AppConfig['logging'] {
    return this.config.logging;
  }

  /** Cabecera con la que se comunica el tenant al backend. */
  get tenantHeaderName(): string {
    return this.config.tenant.headerName;
  }

  /** Indica si un feature flag global está activo. */
  isEnabled(flag: keyof GlobalFeatureFlags): boolean {
    return Boolean(this.config.features[flag]);
  }

  /** Indica si la autenticación usa el backend simulado en lugar de `api-stos`. */
  get useMockAuth(): boolean {
    return this.config.features.useMockAuth ?? this.config.features.useMockBackend;
  }

  /** Indica si el CRUD de empresas de plataforma usa mocks en lugar de `api-stos`. */
  get useMockPlatformTenants(): boolean {
    return this.config.features.useMockPlatformTenants ?? this.config.features.useMockBackend;
  }

  /** Indica si el CRUD de proyectos usa mocks en lugar de `api-stos`. */
  get useMockProjects(): boolean {
    return this.config.features.useMockProjects ?? this.config.features.useMockBackend;
  }

  /** Indica si el panel usa datos simulados en lugar de `api-stos`. */
  get useMockDashboard(): boolean {
    return this.config.features.useMockDashboard ?? this.config.features.useMockBackend;
  }

  /**
   * Construye la URL absoluta de un recurso de la API a partir de un path
   * relativo. Evita URLs literales en los servicios.
   */
  apiUrlFor(path: string): string {
    const base = this.config.apiUrl.replace(/\/+$/, '');
    const normalized = path.startsWith('/') ? path : `/${path}`;

    return `${base}${normalized}`;
  }
}
