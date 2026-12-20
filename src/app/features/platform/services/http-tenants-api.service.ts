import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map, type Observable } from 'rxjs';

import { AppConfigService } from '@core/config/services/app-config.service';
import { API_ROUTES } from '@core/http/api-routes';
import { normalizeTenantFeatures } from '@core/tenant/models/tenant-features.model';
import type { TenantStatus } from '@core/tenant/models/tenant.model';

import { normalizePlanId, planById } from '../models/tenant-plan.model';
import {
  isTenantSector,
  type AvailabilityCheck,
  type TenantDraft,
  type TenantSummary,
} from '../models/tenant-summary.model';
import { TenantsApi, type TenantStatusAction } from './tenants-api';

interface BackendTenantResponse {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly legalName?: string;
  readonly contactEmail?: string;
  readonly sector?: string;
  readonly status: 'active' | 'suspended' | 'cancelled';
  readonly planId?: string;
  readonly planCode?: string;
  readonly domain: {
    readonly subdomain: string;
    readonly customDomain?: string;
  };
  readonly branding: TenantSummary['branding'];
  readonly features?: Partial<TenantSummary['features']>;
  readonly limits: TenantSummary['limits'];
  readonly settings: TenantSummary['settings'];
  readonly usage: TenantSummary['usage'];
  readonly createdAt: string;
}

interface BackendTenantsListResponse {
  readonly items: readonly BackendTenantResponse[];
  readonly total: number;
}

interface BackendCreateTenantResponse {
  readonly tenant: BackendTenantResponse;
}

/**
 * Implementación HTTP del puerto de empresas contra `api-stos` (`/api/platform/tenants`).
 */
@Injectable()
export class HttpTenantsApi extends TenantsApi {
  private readonly http = inject(HttpClient);
  private readonly config = inject(AppConfigService);

  override list(): Observable<readonly TenantSummary[]> {
    const params = new HttpParams().set('limit', '100');

    return this.http
      .get<BackendTenantsListResponse>(this.config.apiUrlFor(API_ROUTES.platform.tenants), {
        params,
      })
      .pipe(map((response) => response.items.map((item) => toTenantSummary(item))));
  }

  override get(slug: string): Observable<TenantSummary | null> {
    return this.http
      .get<BackendTenantResponse>(this.config.apiUrlFor(API_ROUTES.platform.tenant(slug)))
      .pipe(map((item) => (item ? toTenantSummary(item) : null)));
  }

  override create(draft: TenantDraft): Observable<TenantSummary> {
    const body = {
      ...toTenantMutationBody(draft),
      admin: { email: draft.contactEmail.trim() },
    };

    return this.http
      .post<BackendCreateTenantResponse>(
        this.config.apiUrlFor(API_ROUTES.platform.tenants),
        body,
      )
      .pipe(map((response) => toTenantSummary(response.tenant)));
  }

  override update(slug: string, draft: TenantDraft): Observable<TenantSummary> {
    return this.http
      .put<BackendTenantResponse>(
        this.config.apiUrlFor(API_ROUTES.platform.tenant(slug)),
        toTenantMutationBody(draft),
      )
      .pipe(map((item) => toTenantSummary(item)));
  }

  override changeStatus(
    slug: string,
    action: TenantStatusAction,
    reason?: string,
  ): Observable<TenantSummary> {
    const route =
      action === 'suspend'
        ? API_ROUTES.platform.tenantSuspend(slug)
        : action === 'cancel'
          ? API_ROUTES.platform.tenantCancel(slug)
          : API_ROUTES.platform.tenantReactivate(slug);

    return this.http
      .post<BackendTenantResponse>(
        this.config.apiUrlFor(route),
        reason ? { reason } : {},
      )
      .pipe(map((item) => toTenantSummary(item)));
  }

  override checkSubdomainAvailability(subdomain: string): Observable<AvailabilityCheck> {
    const params = new HttpParams().set('subdomain', subdomain);

    return this.http.get<AvailabilityCheck>(
      this.config.apiUrlFor(API_ROUTES.platform.tenantAvailability),
      { params },
    );
  }

  override getQuickComments(slug: string): Observable<readonly string[]> {
    return this.http
      .get<{ comments: readonly string[] }>(
        this.config.apiUrlFor(API_ROUTES.platform.tenantQuickComments(slug)),
      )
      .pipe(map((response) => response.comments));
  }

  override updateQuickComments(
    slug: string,
    comments: readonly string[],
  ): Observable<readonly string[]> {
    return this.http
      .put<{ comments: readonly string[] }>(
        this.config.apiUrlFor(API_ROUTES.platform.tenantQuickComments(slug)),
        { comments },
      )
      .pipe(map((response) => response.comments));
  }
}

function toTenantMutationBody(draft: TenantDraft) {
  return {
    name: draft.name.trim(),
    legalName: draft.legalName.trim() || undefined,
    contactEmail: draft.contactEmail.trim(),
    sector: draft.sector,
    slug: draft.slug.trim().toLowerCase(),
    planCode: draft.plan,
    domain: {
      subdomain: draft.domain.subdomain.trim().toLowerCase(),
      ...(draft.domain.customDomain?.trim()
        ? { customDomain: draft.domain.customDomain.trim() }
        : {}),
    },
    branding: {
      ...(draft.branding.logoUrl?.trim() ? { logoUrl: draft.branding.logoUrl.trim() } : {}),
      ...(draft.branding.faviconUrl?.trim()
        ? { faviconUrl: draft.branding.faviconUrl.trim() }
        : {}),
      colors: draft.branding.colors,
      ...(draft.branding.borderRadius ? { borderRadius: draft.branding.borderRadius } : {}),
      ...(draft.branding.themeMode ? { themeMode: draft.branding.themeMode } : {}),
    },
    settings: draft.settings,
    limits: draft.limits,
    features: draft.features,
  };
}

function toTenantSummary(raw: BackendTenantResponse): TenantSummary {
  const status: TenantStatus = raw.status === 'cancelled' ? 'archived' : raw.status;
  const sector = raw.sector && isTenantSector(raw.sector) ? raw.sector : 'servicios';
  const plan = normalizePlanId(raw.planCode);
  const hasExplicitFeatures =
    raw.features !== undefined && Object.keys(raw.features).length > 0;
  const resolvedFeatures = hasExplicitFeatures
    ? normalizeTenantFeatures(raw.features)
    : normalizeTenantFeatures(
        Object.fromEntries(planById(plan).includedFeatures.map((key) => [key, true])),
      );

  return {
    id: raw.id,
    slug: raw.slug,
    name: raw.name,
    legalName: raw.legalName,
    contactEmail: raw.contactEmail,
    sector,
    status,
    plan,
    domain: raw.domain,
    branding: raw.branding,
    features: resolvedFeatures,
    limits: raw.limits,
    settings: raw.settings,
    usage: raw.usage,
    createdAt: raw.createdAt,
  };
}
