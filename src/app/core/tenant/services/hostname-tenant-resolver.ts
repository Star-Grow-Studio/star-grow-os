import { Injectable, inject } from '@angular/core';

import { SessionService } from '@core/auth/services/session.service';
import type { TenantResolutionConfig } from '@core/config/models/app-config.model';
import { AppConfigService } from '@core/config/services/app-config.service';
import { LoggerService } from '@core/error-handler/services/logger.service';
import type { TenantIdentifier } from '@core/tenant/models/tenant-identifier.model';
import { TenantResolver } from '@core/tenant/services/tenant-resolver';

/** Mínimo de etiquetas de host necesarias para considerar un subdominio. */
const MIN_HOST_LABELS = 3;

const IPV4_PATTERN = /^\d{1,3}(\.\d{1,3}){3}$/;

/**
 * Resuelve el tenant a partir del contexto de sesión o del hostname.
 *
 * Ejemplos:
 * - Sesión autenticada con tenant activo (`api-stos`) → slug del tenant activo
 * - `empresa-a.stargrowos.com` → `empresa-a`
 * - `stargrowos.com` / `localhost` / IP → slug por defecto de configuración
 * - `?tenant=empresa-a` → sólo con backend simulado (desarrollo)
 *
 * Es el ÚNICO punto del frontend que lee `window.location`.
 */
@Injectable()
export class HostnameTenantResolver extends TenantResolver {
  private readonly config = inject(AppConfigService);
  private readonly logger = inject(LoggerService);
  private readonly session = inject(SessionService, { optional: true });

  override async resolve(): Promise<TenantIdentifier> {
    const { tenant, features } = this.config.value;
    const host = this.readHostname();

    const sessionSlug = this.session?.backendTenant?.()?.slug;
    if (sessionSlug) {
      return { slug: sessionSlug, host, source: 'default' };
    }

    const override = features.useMockBackend ? this.readQuerySlug(tenant.queryParam) : null;

    if (override) {
      this.logger.debug('Tenant forzado por parámetro de query.', { slug: override });

      return { slug: override, host, source: 'query' };
    }

    const subdomain = host ? tenantSubdomain(host, tenant) : null;

    if (subdomain) {
      return { slug: subdomain, host, source: 'hostname' };
    }

    this.logger.debug('El host no identifica un tenant; se usa el slug por defecto.', {
      host,
      defaultSlug: tenant.defaultSlug,
    });

    return { slug: tenant.defaultSlug, host, source: 'default' };
  }

  private readHostname(): string | null {
    if (typeof window === 'undefined') {
      return null;
    }

    return window.location.hostname.toLowerCase();
  }

  private readQuerySlug(param: string): string | null {
    if (typeof window === 'undefined') {
      return null;
    }

    const value = new URLSearchParams(window.location.search).get(param)?.trim();

    return value ? value.toLowerCase() : null;
  }

}

/**
 * Slug de tenant que identifica un host, o `null` si el host no es de ningún tenant.
 *
 * Con `baseDomains`, solo cuenta `<slug>.<dominio base>` (una sola etiqueta
 * delante): `star-grow-os.vercel.app` no es un tenant. Sin `baseDomains`, se
 * toma la primera etiqueta de cualquier host de tres o más.
 */
export function tenantSubdomain(
  rawHost: string,
  config: Pick<TenantResolutionConfig, 'reservedSubdomains' | 'baseDomains'>,
): string | null {
  const host = rawHost.toLowerCase();

  if (IPV4_PATTERN.test(host)) {
    return null;
  }

  let candidate: string | undefined;

  if (config.baseDomains?.length) {
    const base = config.baseDomains.find((domain) => host.endsWith(`.${domain.toLowerCase()}`));
    if (!base) {
      return null;
    }
    const prefix = host.slice(0, -(base.length + 1));
    // `a.b.stargrowos.com` no es un subdominio de tenant válido.
    candidate = prefix.includes('.') ? undefined : prefix;
  } else {
    const labels = host.split('.');
    // Dominios de dos etiquetas (stargrowos.com) y hosts locales no identifican tenant.
    candidate = labels.length >= MIN_HOST_LABELS ? labels[0] : undefined;
  }

  if (!candidate || config.reservedSubdomains.includes(candidate)) {
    return null;
  }

  return candidate;
}
