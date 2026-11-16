import { Injectable } from '@angular/core';
import { delay, of, type Observable } from 'rxjs';

import { DEFAULT_TENANT_SETTINGS } from '@core/tenant/models/tenant-settings.model';
import { normalizeTenantFeatures } from '@core/tenant/models/tenant-features.model';
import type { TenantConfig } from '@core/tenant/models/tenant-config.model';
import type { TenantIdentifier } from '@core/tenant/models/tenant-identifier.model';
import type { TenantBranding } from '@core/tenant/models/tenant-branding.model';
import { TenantGateway } from '@core/tenant/services/tenant-gateway';
import { hslToHex } from '@shared/utils/color.util';

/** Latencia simulada para reproducir el comportamiento de red. */
const MOCK_LATENCY_MS = 250;

/** Rango completo del círculo cromático. */
const HUE_RANGE = 360;

/** Módulos habilitados en el tenant simulado (analytics queda deshabilitado a propósito). */
const MOCK_ENABLED_FEATURES = normalizeTenantFeatures({
  projects: true,
  assignments: true,
  employees: true,
  evidence: true,
  reports: true,
  feedback: true,
  requests: true,
  analytics: false,
});

/**
 * ============================================================
 * IMPLEMENTACIÓN SIMULADA · SÓLO DESARROLLO (`useMockBackend`)
 * ============================================================
 *
 * Permite validar la arquitectura (resolución, branding, features) sin API.
 * No contiene ningún tenant real ni lógica de negocio: genera la configuración
 * a partir del slug resuelto.
 */
@Injectable()
export class MockTenantGateway extends TenantGateway {
  override loadConfig(identifier: TenantIdentifier): Observable<TenantConfig> {
    const slug = identifier.slug ?? 'platform-default';

    return of(createMockTenantConfig(slug)).pipe(delay(MOCK_LATENCY_MS));
  }
}

/** Construye una configuración de tenant simulada y determinista. */
export function createMockTenantConfig(slug: string): TenantConfig {
  return {
    tenant: {
      id: `mock-tenant-${slug}`,
      slug,
      name: formatTenantName(slug),
      status: 'active',
      locale: DEFAULT_TENANT_SETTINGS.locale,
      timezone: DEFAULT_TENANT_SETTINGS.timezone,
      domain: `${slug}.stargrowos.com`,
    },
    branding: createMockBranding(slug),
    features: MOCK_ENABLED_FEATURES,
    settings: DEFAULT_TENANT_SETTINGS,
  };
}

/** Deriva un branding determinista desde el slug (demuestra el theming dinámico). */
function createMockBranding(slug: string): TenantBranding {
  const hue = hashSlug(slug) % HUE_RANGE;

  return {
    colors: {
      primary: hslToHex(hue, 72, 46),
      secondary: hslToHex((hue + 28) % HUE_RANGE, 62, 32),
      accent: hslToHex((hue + 190) % HUE_RANGE, 76, 48),
      success: '#16A34A',
      warning: '#D97706',
      danger: '#DC2626',
    },
    borderRadius: '0.5rem',
    themeMode: 'system',
  };
}

/** Convierte `empresa-a` en `Empresa A`. */
function formatTenantName(slug: string): string {
  return slug
    .split(/[-_.]/)
    .filter((part) => part.length > 0)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

/** Hash simple y estable (sin dependencias) para derivar el color del tenant. */
function hashSlug(slug: string): number {
  let hash = 0;

  for (const character of slug) {
    hash = (hash * 31 + character.charCodeAt(0)) % Number.MAX_SAFE_INTEGER;
  }

  return hash;
}
