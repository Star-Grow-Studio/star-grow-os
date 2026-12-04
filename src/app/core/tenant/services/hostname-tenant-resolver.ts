import { Injectable, inject } from '@angular/core';

import { SessionService } from '@core/auth/services/session.service';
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

    const subdomain = host
      ? this.extractSubdomain(host, tenant.reservedSubdomains)
      : null;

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

  private extractSubdomain(host: string, reserved: readonly string[]): string | null {
    if (IPV4_PATTERN.test(host)) {
      return null;
    }

    const labels = host.split('.');

    // Dominios de dos etiquetas (stargrowos.com) y hosts locales no identifican tenant.
    if (labels.length < MIN_HOST_LABELS) {
      return null;
    }

    const candidate = labels[0] ?? '';

    if (!candidate || reserved.includes(candidate)) {
      return null;
    }

    return candidate;
  }
}
