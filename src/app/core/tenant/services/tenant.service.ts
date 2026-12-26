import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { userMessageFor } from '@core/http/handlers/error-normalizer';
import { ThemeService } from '@core/theme/services/theme.service';
import type { TenantBranding } from '@core/tenant/models/tenant-branding.model';
import type { ThemeMode } from '@core/theme/models/theme.model';
import type { TenantConfig } from '@core/tenant/models/tenant-config.model';
import type { TenantFeatureKey, TenantFeatures } from '@core/tenant/models/tenant-features.model';
import type { TenantSettings } from '@core/tenant/models/tenant-settings.model';
import type { Tenant } from '@core/tenant/models/tenant.model';
import { TenantGateway } from '@core/tenant/services/tenant-gateway';
import { TenantResolver } from '@core/tenant/services/tenant-resolver';
import { createAppError, isAppError, type AppError } from '@shared/models/app-error.model';

/** Estado de carga de la configuración del tenant. */
export type TenantLoadStatus = 'idle' | 'loading' | 'loaded' | 'error';

interface TenantState {
  readonly loadStatus: TenantLoadStatus;
  readonly tenant: Tenant | null;
  readonly branding: TenantBranding | null;
  readonly features: TenantFeatures | null;
  readonly settings: TenantSettings | null;
  readonly error: AppError | null;
}

const INITIAL_STATE: TenantState = {
  loadStatus: 'idle',
  tenant: null,
  branding: null,
  features: null,
  settings: null,
  error: null,
};

/** Clave de persistencia de datos corporativos de la organización */

/** Opciones de carga del tenant. */
export interface LoadTenantOptions {
  /** Fuerza una recarga aunque el tenant ya esté cargado. */
  readonly force?: boolean;
}

/**
 * Contexto del tenant activo: ÚNICA fuente de verdad.
 *
 * Responsabilidades:
 * 1. Resolver la identidad del tenant (`TenantResolver`).
 * 2. Cargar su configuración (`TenantGateway`).
 * 3. Exponerla como señales de sólo lectura.
 * 4. Aplicar el branding al tema (`ThemeService`).
 *
 * Ningún otro servicio guarda copia del tenant.
 */
@Injectable({ providedIn: 'root' })
export class TenantService {
  private readonly gateway = inject(TenantGateway);
  private readonly resolver = inject(TenantResolver);
  private readonly theme = inject(ThemeService);

  private readonly state = signal<TenantState>(INITIAL_STATE);
  private inFlight: Promise<Tenant> | null = null;
  private backendTenantOverride: {
    readonly id: string;
    readonly name: string;
    readonly slug: string;
    readonly logoUrl?: string | null;
  } | null = null;

  readonly tenant = computed(() => this.state().tenant);
  readonly tenantId = computed(() => this.state().tenant?.id ?? null);
  readonly tenantSlug = computed(() => this.state().tenant?.slug ?? null);
  readonly branding = computed(() => this.state().branding);
  readonly features = computed(() => this.state().features);
  readonly settings = computed(() => this.state().settings);
  readonly loadStatus = computed(() => this.state().loadStatus);
  readonly isLoading = computed(() => this.state().loadStatus === 'loading');
  readonly isLoaded = computed(
    () => this.state().loadStatus === 'loaded' && this.state().tenant !== null,
  );
  readonly error = computed(() => this.state().error);

  /** Configuración completa cuando todas sus partes están disponibles. */
  readonly config = computed<TenantConfig | null>(() => {
    const { tenant, branding, features, settings } = this.state();

    if (!tenant || !branding || !features || !settings) {
      return null;
    }

    return { tenant, branding, features, settings };
  });

  /** Indica si el módulo está habilitado para el tenant activo. */
  isFeatureEnabled(feature: TenantFeatureKey): boolean {
    return this.state().features?.[feature] ?? false;
  }

  /**
   * Garantiza que el tenant esté cargado.
   * Las llamadas concurrentes comparten la misma promesa (no hay cargas duplicadas).
   */
  async loadTenant(options: LoadTenantOptions = {}): Promise<Tenant> {
    const { force = false } = options;
    const current = this.state().tenant;

    if (!force && current) {
      return current;
    }

    if (this.inFlight) {
      return this.inFlight;
    }

    this.inFlight = this.performLoad();

    try {
      return await this.inFlight;
    } finally {
      this.inFlight = null;
    }
  }

  /** Establece (o limpia) la identidad del tenant sin tocar el branding. */
  setTenant(tenant: Tenant | null): void {
    if (!tenant) {
      this.clearTenant();

      return;
    }

    this.state.update((state) => ({
      ...state,
      tenant,
      loadStatus: 'loaded',
      error: null,
    }));
  }

  /** Aplica una configuración completa y sincroniza el tema. */
  setConfig(config: TenantConfig): void {
    const tenant = config.tenant;
    const branding = config.branding;

    this.state.set({
      loadStatus: 'loaded',
      tenant,
      branding,
      features: config.features,
      settings: config.settings,
      error: null,
    });
    this.theme.applyBranding(branding);
  }

  /** Aplica en vivo el color principal y el tema por defecto que guardó la empresa. */
  updateAppearance(primary: string, themeMode: ThemeMode): void {
    const current = this.state().branding;
    if (!current) return;
    const branding: TenantBranding = { ...current, colors: { ...current.colors, primary }, themeMode };
    this.state.update((state) => ({ ...state, branding }));
    this.theme.applyBranding(branding);
  }

  /** Actualiza reactivamente el logotipo del branding */
  updateBrandingLogo(logoUrl: string): void {
    this.state.update((state) => {
      const currentBranding = state.branding ?? {
        colors: {
          primary: '#1877F2',
          secondary: '#0F172A',
          accent: '#0EA5E9',
          success: '#16A34A',
          warning: '#D97706',
          danger: '#DC2626',
        },
        borderRadius: '0.5rem',
        themeMode: 'system',
      };

      return {
        ...state,
        branding: {
          ...currentBranding,
          logoUrl,
        },
      };
    });
    this.theme.applyFavicon(this.state().branding);
  }

  /** Actualiza reactivamente el nombre / razón social del tenant */
  updateTenantName(name: string): void {
    this.state.update((state) => {
      if (!state.tenant) {
        return {
          ...state,
          tenant: {
            id: 'tenant-opera-01',
            slug: 'opera',
            name,
            status: 'active',
            locale: 'es-CO',
            timezone: 'America/Bogota',
            domain: 'opera.stargrowos.com',
          },
        };
      }

      return {
        ...state,
        tenant: {
          ...state.tenant,
          name,
        },
      };
    });
  }

  /** Actualiza simultáneamente el nombre de la empresa y el logotipo en el branding */
  updateTenantIdentity(name: string, logoUrl?: string): void {
    this.updateTenantName(name);
    if (logoUrl !== undefined) {
      this.updateBrandingLogo(logoUrl);
    }
  }

  /** Registra la identidad real del tenant recibida desde `GET /api/me`. */
  setBackendTenant(
    tenant: {
      readonly id: string;
      readonly name: string;
      readonly slug: string;
      readonly logoUrl?: string | null;
    } | null,
  ): void {
    this.backendTenantOverride = tenant;
    const loaded = this.tenant();
    if (!tenant || !loaded) {
      return;
    }
    if (loaded.slug === tenant.slug) {
      // El nombre y el logotipo cambian sin esperar a otra carga.
      this.updateTenantIdentity(tenant.name, tenant.logoUrl ?? undefined);
    } else {
      // Lo cargado era otro tenant (la marca por defecto del login, por ejemplo):
      // se descarta para que la siguiente carga traiga el de la sesión.
      this.state.set(INITIAL_STATE);
    }
  }

  /**
   * Vacía el contexto del tenant. La marca visible se conserva hasta que cargue
   * otra: así `/auth/select-context` o el login no pierden el color por el camino.
   */
  clearTenant(): void {
    this.backendTenantOverride = null;
    this.state.set(INITIAL_STATE);
  }

  private async performLoad(): Promise<Tenant> {
    this.state.update((state) => ({ ...state, loadStatus: 'loading', error: null }));

    try {
      const identifier = await this.resolver.resolve();
      const config = await firstValueFrom(this.gateway.loadConfig(identifier));
      const backendTenant = this.backendTenantOverride;
      const mergedConfig: TenantConfig =
        backendTenant && backendTenant.slug === config.tenant.slug
          ? {
              ...config,
              tenant: {
                ...config.tenant,
                id: backendTenant.id,
                name: backendTenant.name,
                slug: backendTenant.slug,
              },
              branding: backendTenant.logoUrl
                ? { ...config.branding, logoUrl: backendTenant.logoUrl }
                : config.branding,
            }
          : config;
      this.setConfig(mergedConfig);

      return mergedConfig.tenant;
    } catch (error) {
      const appError = createAppError({
        kind: 'tenant-unavailable',
        userMessage: userMessageFor('tenant-unavailable'),
        technicalMessage: describeFailure(error),
        cause: error,
      });

      this.state.update((state) => ({ ...state, loadStatus: 'error', error: appError }));

      throw appError;
    }
  }
}

/** Extrae un detalle técnico legible del error original. */
function describeFailure(error: unknown): string {
  if (isAppError(error)) {
    return error.technicalMessage;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}
