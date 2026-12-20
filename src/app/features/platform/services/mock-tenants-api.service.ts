import { Injectable } from '@angular/core';
import { delay, Observable, of, throwError } from 'rxjs';

import { isReservedSubdomain } from '../models/tenant-wizard.model';
import type {
  AvailabilityCheck,
  TenantDraft,
  TenantSummary,
} from '../models/tenant-summary.model';
import { createSeedTenants } from './tenant-seed';
import { TenantsApi, type TenantStatusAction } from './tenants-api';

/** Latencia simulada de red (ms). */
const MOCK_LATENCY_MS = 320;
/** Intentos de sugerencia al proponer un subdominio libre. */
const SUGGESTION_ATTEMPTS = 5;

/**
 * ============================================================
 * IMPLEMENTACIÓN SIMULADA · SÓLO DESARROLLO (`useMockBackend`)
 * ============================================================
 *
 * Mantiene las empresas en memoria para poder crear y editar sin backend: lo
 * creado en el asistente aparece de inmediato en la lista. Al conectar la API
 * real, esta clase se deja de usar (ver `tenants-api.providers.ts`).
 */
@Injectable()
export class MockTenantsApi extends TenantsApi {
  private tenants: TenantSummary[] = [...createSeedTenants()];
  private sequence = this.tenants.length;
  private quickComments = new Map<string, readonly string[]>();

  override list(): Observable<readonly TenantSummary[]> {
    return of([...this.tenants]).pipe(delay(MOCK_LATENCY_MS));
  }

  override get(slug: string): Observable<TenantSummary | null> {
    return of(this.find(slug)).pipe(delay(MOCK_LATENCY_MS));
  }

  override create(draft: TenantDraft): Observable<TenantSummary> {
    if (this.find(draft.slug) || this.isSubdomainTaken(draft.domain.subdomain)) {
      return throwError(() => new Error('El identificador ya está en uso.'));
    }

    this.sequence += 1;

    const created: TenantSummary = {
      id: `t-${1000 + this.sequence}`,
      slug: draft.slug,
      name: draft.name,
      legalName: draft.legalName,
      contactEmail: draft.contactEmail,
      sector: draft.sector,
      status: 'active',
      plan: draft.plan,
      domain: draft.domain,
      branding: draft.branding,
      features: draft.features,
      limits: draft.limits,
      settings: draft.settings,
      usage: { users: 0, projects: 0, storageGb: 0 },
      createdAt: new Date().toISOString(),
    };

    this.tenants = [...this.tenants, created];

    return of(created).pipe(delay(MOCK_LATENCY_MS));
  }

  override update(slug: string, draft: TenantDraft): Observable<TenantSummary> {
    const current = this.find(slug);

    if (!current) {
      return throwError(() => new Error('La empresa no existe.'));
    }

    const updated: TenantSummary = {
      ...current,
      name: draft.name,
      legalName: draft.legalName,
      contactEmail: draft.contactEmail,
      sector: draft.sector,
      slug: draft.slug,
      plan: draft.plan,
      domain: draft.domain,
      branding: draft.branding,
      features: draft.features,
      limits: draft.limits,
      settings: draft.settings,
    };

    this.tenants = this.tenants.map((tenant) => (tenant.slug === slug ? updated : tenant));

    return of(updated).pipe(delay(MOCK_LATENCY_MS));
  }

  override changeStatus(slug: string, action: TenantStatusAction): Observable<TenantSummary> {
    const current = this.find(slug);

    if (!current) {
      return throwError(() => new Error('La empresa no existe.'));
    }

    const nextStatus =
      action === 'suspend'
        ? 'suspended'
        : action === 'reactivate' || action === 'unarchive'
          ? 'active'
          : 'archived';
    const updated: TenantSummary = { ...current, status: nextStatus };

    this.tenants = this.tenants.map((tenant) => (tenant.slug === slug ? updated : tenant));

    return of(updated).pipe(delay(MOCK_LATENCY_MS));
  }

  override checkSubdomainAvailability(subdomain: string): Observable<AvailabilityCheck> {
    const normalized = subdomain.trim().toLowerCase();

    if (normalized.length === 0) {
      const idle: AvailabilityCheck = { status: 'idle' };

      return of(idle).pipe(delay(MOCK_LATENCY_MS));
    }

    if (this.isSubdomainTaken(normalized)) {
      const taken: AvailabilityCheck = {
        status: 'taken',
        suggestion: this.suggestSubdomain(normalized),
      };

      return of(taken).pipe(delay(MOCK_LATENCY_MS));
    }

    const available: AvailabilityCheck = { status: 'available' };

    return of(available).pipe(delay(MOCK_LATENCY_MS));
  }

  override getQuickComments(slug: string): Observable<readonly string[]> {
    return of([...(this.quickComments.get(slug) ?? [])]).pipe(delay(MOCK_LATENCY_MS));
  }

  override updateQuickComments(
    slug: string,
    comments: readonly string[],
  ): Observable<readonly string[]> {
    if (!this.find(slug)) {
      return throwError(() => new Error('La empresa no existe.'));
    }

    const normalized = [...new Set(comments.map((comment) => comment.trim()).filter(Boolean))];

    this.quickComments.set(slug, normalized);

    return of([...normalized]).pipe(delay(MOCK_LATENCY_MS));
  }

  private find(slug: string): TenantSummary | null {
    return this.tenants.find((tenant) => tenant.slug === slug) ?? null;
  }

  private isSubdomainTaken(subdomain: string): boolean {
    return (
      isReservedSubdomain(subdomain) ||
      this.tenants.some(
        (tenant) => tenant.domain.subdomain === subdomain || tenant.slug === subdomain,
      )
    );
  }

  /** Propone una alternativa libre (`base-1`, `base-2`…). */
  private suggestSubdomain(base: string): string | undefined {
    for (let index = 1; index <= SUGGESTION_ATTEMPTS; index += 1) {
      const candidate = `${base}-${index}`;

      if (!this.isSubdomainTaken(candidate)) {
        return candidate;
      }
    }

    return undefined;
  }
}
