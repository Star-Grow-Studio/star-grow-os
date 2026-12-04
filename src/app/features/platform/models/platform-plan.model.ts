/** Regla de formato para el código de un plan (equivalente a `CreatePlanDto`). */
export const PLAN_CODE_PATTERN = /^[a-z0-9][a-z0-9_-]{1,49}$/;

export const BYTES_PER_GB = 1024 * 1024 * 1024;
const GB_PER_TB = 1024;

/** Módulo incluido en un plan según la respuesta del backend. */
export interface PlatformPlanModule {
  readonly code: string;
  readonly name: string;
  readonly configuration: Readonly<Record<string, unknown>>;
}

/** Plan comercial administrado en Plataforma (`/api/platform/plans`). */
export interface PlatformPlan {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly maxUsers: number;
  readonly maxProjects: number;
  readonly storageLimitBytes: number;
  readonly isActive: boolean;
  readonly modules: readonly PlatformPlanModule[];
  readonly tenantsCount: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

/** Módulo asignable devuelto por `GET /api/platform/modules`. */
export interface AssignableModule {
  readonly code: string;
  readonly name: string;
  readonly description: string | null;
}

/** Elemento para asociar un módulo a un plan. */
export interface PlanModuleItemInput {
  readonly code: string;
  readonly configuration?: Readonly<Record<string, unknown>>;
}

/** Carga útil para crear un plan. */
export interface CreatePlanInput {
  readonly code: string;
  readonly name: string;
  readonly maxUsers: number;
  readonly maxProjects: number;
  readonly storageLimitBytes: number;
  readonly modules: readonly PlanModuleItemInput[];
}

/** Carga útil para actualizar propiedades editables de un plan (sin `code`). */
export interface UpdatePlanInput {
  readonly name?: string;
  readonly maxUsers?: number;
  readonly maxProjects?: number;
  readonly storageLimitBytes?: number;
}

/** Convierte bytes en gigabytes enteros redondeados (mínimo 1 GB si es > 0). */
export function bytesToGb(bytes: number): number {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return 0;
  }

  return Math.max(1, Math.round(bytes / BYTES_PER_GB));
}

/** Convierte gigabytes enteros a bytes exactos para la API. */
export function gbToBytes(gb: number): number {
  return Math.max(0, Math.round(gb)) * BYTES_PER_GB;
}

/** Etiqueta legible de capacidad de almacenamiento (GB o TB). */
export function formatStorageCapacity(bytes: number): string {
  const gb = bytesToGb(bytes);

  if (gb === 0) {
    return '0 GB';
  }

  if (gb >= GB_PER_TB && gb % GB_PER_TB === 0) {
    return `${gb / GB_PER_TB} TB`;
  }

  return `${gb} GB`;
}
