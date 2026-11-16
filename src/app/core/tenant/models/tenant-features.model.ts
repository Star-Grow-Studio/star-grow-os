/**
 * Módulos contratables por tenant.
 *
 * Ampliar un módulo nuevo implica: añadir la propiedad aquí, la clave en
 * `TENANT_FEATURE_KEYS` y su valor por defecto en `normalizeTenantFeatures`.
 */
export interface TenantFeatures {
  readonly projects: boolean;
  readonly assignments: boolean;
  readonly employees: boolean;
  readonly evidence: boolean;
  readonly reports: boolean;
  readonly feedback: boolean;
  readonly requests: boolean;
  readonly analytics: boolean;
}

/** Claves de módulos soportadas (permite validar respuestas de la API). */
export const TENANT_FEATURE_KEYS = [
  'projects',
  'assignments',
  'employees',
  'evidence',
  'reports',
  'feedback',
  'requests',
  'analytics',
] as const;

export type TenantFeatureKey = keyof TenantFeatures;

/** Comprueba si un valor recibido corresponde a un módulo conocido. */
export function isTenantFeatureKey(value: string): value is TenantFeatureKey {
  return (TENANT_FEATURE_KEYS as readonly string[]).includes(value);
}

/**
 * Normaliza el bloque de módulos recibido de la API.
 * Cualquier módulo ausente se considera deshabilitado (fail-safe).
 */
export function normalizeTenantFeatures(input: Partial<TenantFeatures> | null | undefined): TenantFeatures {
  const source = input ?? {};

  return {
    projects: source.projects ?? false,
    assignments: source.assignments ?? false,
    employees: source.employees ?? false,
    evidence: source.evidence ?? false,
    reports: source.reports ?? false,
    feedback: source.feedback ?? false,
    requests: source.requests ?? true,
    analytics: source.analytics ?? false,
  };
}
