import type { TenantFeatureKey } from '@core/tenant/models/tenant-features.model';

/** Identificador de plan comercial. */
export type TenantPlanId = 'basic' | 'professional' | 'enterprise';

/** Plan comercial de la plataforma. */
export interface TenantPlan {
  readonly id: TenantPlanId;
  readonly name: string;
  readonly tagline: string;
  readonly highlights: readonly string[];
  readonly limits: TenantLimits;
  /** Módulos incluidos en el plan. */
  readonly includedFeatures: readonly TenantFeatureKey[];
  /** Marca el plan sugerido por Star Grow OS. */
  readonly recommended?: boolean;
}

/** Límites de capacidad de un tenant. */
export interface TenantLimits {
  readonly users: number;
  readonly projects: number;
  readonly storageGb: number;
}

const BASIC_FEATURES: readonly TenantFeatureKey[] = [
  'projects',
  'assignments',
  'evidence',
];

const PROFESSIONAL_FEATURES: readonly TenantFeatureKey[] = [
  ...BASIC_FEATURES,
  'employees',
  'reports',
  'feedback',
];

const ENTERPRISE_FEATURES: readonly TenantFeatureKey[] = [...PROFESSIONAL_FEATURES, 'analytics'];

/** Catálogo de planes comerciales. */
export const TENANT_PLANS: readonly TenantPlan[] = [
  {
    id: 'basic',
    name: 'Básico',
    tagline: 'Para equipos pequeños que empiezan a ordenar su operación.',
    highlights: ['Hasta 25 usuarios', '20 GB de evidencias', 'Acompañamiento por correo'],
    limits: { users: 25, projects: 50, storageGb: 20 },
    includedFeatures: BASIC_FEATURES,
  },
  {
    id: 'professional',
    name: 'Profesional',
    tagline: 'Para empresas en crecimiento que necesitan control y trazabilidad.',
    highlights: ['Hasta 100 usuarios', '100 GB de evidencias', 'Informes y retroalimentación'],
    limits: { users: 100, projects: 500, storageGb: 100 },
    includedFeatures: PROFESSIONAL_FEATURES,
    recommended: true,
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    tagline: 'Para operaciones grandes con analítica y dominio propio.',
    highlights: ['Usuarios ilimitados', '1 TB de evidencias', 'Analítica y soporte prioritario'],
    limits: { users: 1000, projects: 5000, storageGb: 1024 },
    includedFeatures: ENTERPRISE_FEATURES,
  },
];

/** Plan por defecto al crear una empresa. */
export const DEFAULT_PLAN_ID: TenantPlanId = 'professional';

/** Devuelve el plan indicado (o el plan básico como respaldo seguro para códigos legacy como `starter`). */
export function planById(id: string): TenantPlan {
  const plan = TENANT_PLANS.find((candidate) => candidate.id === id);

  if (plan) {
    return plan;
  }

  return TENANT_PLANS[0];
}

/** Normaliza códigos de plan externos (`starter` → `basic`) a un `TenantPlanId` conocido. */
export function normalizePlanId(code: string | null | undefined): TenantPlanId {
  if (code && isTenantPlanId(code)) {
    return code;
  }

  return 'basic';
}

/** Type guard de `TenantPlanId`. */
export function isTenantPlanId(value: string): value is TenantPlanId {
  return TENANT_PLANS.some((plan) => plan.id === value);
}
