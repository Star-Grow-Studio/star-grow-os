import { normalizeTenantFeatures } from '@core/tenant/models/tenant-features.model';
import { DEFAULT_TENANT_SETTINGS } from '@core/tenant/models/tenant-settings.model';
import type { TenantSettings } from '@core/tenant/models/tenant-settings.model';
import type { TenantStatus } from '@core/tenant/models/tenant.model';

import { planById, type TenantPlanId } from '../models/tenant-plan.model';
import type { TenantSector, TenantSummary, TenantUsage } from '../models/tenant-summary.model';
import { BRAND_PRESETS } from '../models/tenant-wizard.model';

/**
 * ============================================================
 * DATOS DE EJEMPLO · SÓLO CON BACKEND SIMULADO
 * ============================================================
 *
 * Empresas inventadas para poder diseñar y validar el área de plataforma sin
 * API. No representan a ningún cliente real: se sustituyen por los datos que
 * devuelva el backend en cuanto exista.
 */

interface SeedInput {
  readonly id: string;
  readonly name: string;
  readonly legalName: string;
  readonly slug: string;
  readonly contactEmail: string;
  readonly sector: TenantSector;
  readonly status: TenantStatus;
  readonly plan: TenantPlanId;
  readonly presetId: string;
  readonly usage: TenantUsage;
  readonly createdAt: string;
  readonly enabledFeatures: readonly string[];
  readonly settings?: TenantSettings;
}

const SEED_INPUTS: readonly SeedInput[] = [
  {
    id: 't-1001',
    name: 'Aurora Servicios',
    legalName: 'Aurora Servicios Integrales S.A.S.',
    slug: 'aurora',
    contactEmail: 'operaciones@aurora.example',
    sector: 'servicios',
    status: 'active',
    plan: 'professional',
    presetId: 'corporate',
    usage: { users: 42, projects: 18, storageGb: 12 },
    createdAt: '2025-11-04T09:12:00.000Z',
    enabledFeatures: ['projects', 'assignments', 'evidence', 'employees', 'reports', 'feedback'],
    settings: { ...DEFAULT_TENANT_SETTINGS, locale: 'es-CO', timezone: 'America/Bogota' },
  },
  {
    id: 't-1002',
    name: 'Nébula Logistics',
    legalName: 'Nébula Logistics S.A.',
    slug: 'nebula',
    contactEmail: 'tecnologia@nebula.example',
    sector: 'logistica',
    status: 'active',
    plan: 'enterprise',
    presetId: 'ocean',
    usage: { users: 318, projects: 402, storageGb: 148 },
    createdAt: '2025-06-19T14:40:00.000Z',
    enabledFeatures: [
      'projects',
      'assignments',
      'evidence',
      'employees',
      'reports',
      'feedback',
      'analytics',
    ],
    settings: { ...DEFAULT_TENANT_SETTINGS, locale: 'es-MX', timezone: 'America/Mexico_City' },
  },
  {
    id: 't-1003',
    name: 'Cumbre Salud',
    legalName: 'Cumbre Salud IPS S.A.S.',
    slug: 'cumbre-salud',
    contactEmail: 'gerencia@cumbre.example',
    sector: 'salud',
    status: 'trial',
    plan: 'professional',
    presetId: 'elegant',
    usage: { users: 24, projects: 7, storageGb: 3 },
    createdAt: '2026-08-30T11:05:00.000Z',
    enabledFeatures: ['projects', 'assignments', 'evidence', 'reports'],
    settings: { ...DEFAULT_TENANT_SETTINGS, locale: 'es-CO', timezone: 'America/Bogota' },
  },
  {
    id: 't-1004',
    name: 'Río Verde Agro',
    legalName: 'Río Verde Agroindustria Ltda.',
    slug: 'rio-verde',
    contactEmail: 'administracion@rioverde.example',
    sector: 'otro',
    status: 'active',
    plan: 'basic',
    presetId: 'minimal',
    usage: { users: 12, projects: 9, storageGb: 2 },
    createdAt: '2026-02-11T08:20:00.000Z',
    enabledFeatures: ['projects', 'assignments', 'evidence'],
    settings: { ...DEFAULT_TENANT_SETTINGS, locale: 'es', timezone: 'America/Lima' },
  },
  {
    id: 't-1005',
    name: 'Andes Retail',
    legalName: 'Andes Retail Group S.A.C.',
    slug: 'andes-retail',
    contactEmail: 'plataforma@andesretail.example',
    sector: 'retail',
    status: 'suspended',
    plan: 'professional',
    presetId: 'energetic',
    usage: { users: 61, projects: 33, storageGb: 21 },
    createdAt: '2025-09-02T16:55:00.000Z',
    enabledFeatures: ['projects', 'assignments', 'evidence', 'employees', 'reports'],
    settings: { ...DEFAULT_TENANT_SETTINGS, locale: 'es-CO', timezone: 'America/Bogota' },
  },
  {
    id: 't-1006',
    name: 'Horizonte Educa',
    legalName: 'Horizonte Educativo S.A.S.',
    slug: 'horizonte',
    contactEmail: 'proyectos@horizonte.example',
    sector: 'educacion',
    status: 'trial',
    plan: 'basic',
    presetId: 'minimal',
    usage: { users: 8, projects: 4, storageGb: 1 },
    createdAt: '2026-09-12T10:00:00.000Z',
    enabledFeatures: ['projects', 'evidence'],
    settings: { ...DEFAULT_TENANT_SETTINGS, locale: 'es-CO', timezone: 'America/Bogota' },
  },
];

/** Construye la lista de empresas de ejemplo. */
export function createSeedTenants(): readonly TenantSummary[] {
  return SEED_INPUTS.map((input) => {
    const plan = planById(input.plan);
    const preset = BRAND_PRESETS.find((candidate) => candidate.id === input.presetId);

    return {
      id: input.id,
      slug: input.slug,
      name: input.name,
      legalName: input.legalName,
      contactEmail: input.contactEmail,
      sector: input.sector,
      status: input.status,
      plan: plan.id,
      domain: { subdomain: input.slug, customDomain: undefined },
      branding: {
        colors: preset?.colors ?? BRAND_PRESETS[0].colors,
        borderRadius: '0.75rem',
        themeMode: 'system',
      },
      features: normalizeTenantFeatures(
        Object.fromEntries(input.enabledFeatures.map((key) => [key, true])),
      ),
      limits: plan.limits,
      settings: input.settings ?? DEFAULT_TENANT_SETTINGS,
      usage: input.usage,
      createdAt: input.createdAt,
    };
  });
}
