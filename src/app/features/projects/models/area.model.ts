/**
 * Entidad de base de datos para la tabla `areas`.
 */
export interface AreaEntity {
  readonly id: string;
  readonly tenantId: string;
  readonly projectId: string;
  readonly name: string;
  readonly description?: string | null;
  readonly parentId?: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

/** Área tal como la entrega el puerto, con sus dependencias. */
export interface AreaRecord extends AreaEntity {
  readonly photosCount: number;
  readonly assignmentsCount: number;
  readonly tasksCount: number;
  /** Imagen que identifica el área (URL temporal), si tiene. */
  readonly imageUrl?: string | null;
}

/**
 * Modelo de presentación con jerarquía y metadatos de dependencias.
 */
export interface AreaItem extends AreaRecord {
  readonly subareas: readonly AreaItem[];
}

/**
 * Parámetros para la creación de un área o subárea.
 */
export interface CreateAreaDto {
  readonly projectId: string;
  readonly name: string;
  readonly description?: string;
  readonly parentId?: string | null;
}

/**
 * Parámetros para actualizar un área o subárea existente.
 */
export interface UpdateAreaDto {
  readonly name: string;
  readonly description?: string;
}

/**
 * Resultado de verificación de dependencias para eliminación segura.
 */
export interface AreaDependencyCheck {
  readonly canDelete: boolean;
  readonly subareasCount: number;
  readonly assignmentsCount: number;
  readonly tasksCount: number;
  readonly message?: string;
}

/**
 * Métricas de resumen calculadas para las estructuras del proyecto.
 */
export interface AreaSummaryKPIs {
  readonly totalAreas: number;
  readonly totalSubareas: number;
  readonly totalStructures: number;
}
