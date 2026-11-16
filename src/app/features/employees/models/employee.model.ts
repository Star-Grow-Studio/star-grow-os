import type { BadgeVariant } from '@shared/components/badge/badge.component';
import type { IconName } from '@shared/components/icon/icon-registry';

/**
 * Estados operativos de un colaborador según el flujo de campo y ERP OPERA.
 */
export type EmployeeStatus = 'active' | 'in_field' | 'inactive';

/**
 * Metadata visual para el estado del colaborador.
 */
export interface EmployeeStatusMeta {
  readonly label: string;
  readonly variant: BadgeVariant;
  readonly dotColor: string;
  readonly description: string;
}

export const EMPLOYEE_STATUS_MAP: Record<EmployeeStatus, EmployeeStatusMeta> = {
  active: {
    label: 'Disponible',
    variant: 'success',
    dotColor: '#10b981',
    description: 'Listo para asignación de nuevas tareas en obra',
  },
  in_field: {
    label: 'En campo',
    variant: 'info',
    dotColor: '#0284c7',
    description: 'Ejecutando labores operativas en proyecto',
  },
  inactive: {
    label: 'Inactivo / Licencia',
    variant: 'neutral',
    dotColor: '#94a3b8',
    description: 'Pausa operativa temporal o retiro',
  },
};

/**
 * Proyecto vinculado a un colaborador (representa `projects_tenant_users` en BDD).
 */
export interface EmployeeProjectRef {
  readonly id: string;
  readonly name: string;
  readonly code: string;
}

/**
 * Entidad Colaborador (derivada de `tenant_users` + `projects_tenant_users`).
 */
export interface Employee {
  readonly id: string;
  readonly tenantId: string;
  readonly name: string;
  readonly email: string;
  readonly phone: string;
  readonly roleTitle: string;
  readonly specialty: string;
  readonly status: EmployeeStatus;
  readonly assignedProjects: readonly EmployeeProjectRef[];
  readonly activeAssignmentsCount: number;
  readonly completedAssignmentsCount: number;
  readonly completionRate: number; // Porcentaje 0 - 100
  readonly avatarUrl?: string;
  readonly joinedAt: string;
  readonly lastActiveAt: string;
}

/**
 * Filtros de búsqueda y segmentación de colaboradores.
 */
export interface EmployeeFilters {
  readonly search: string;
  readonly projectId: string;
  readonly status: string;
  readonly specialty: string;
}

/**
 * DTO para creación de nuevo colaborador.
 */
export interface CreateEmployeeDto {
  readonly name: string;
  readonly email: string;
  readonly phone: string;
  readonly roleTitle: string;
  readonly specialty: string;
  readonly status: EmployeeStatus;
  readonly projectIds: readonly string[];
}

/**
 * DTO para edición de colaborador existente.
 */
export interface UpdateEmployeeDto extends Partial<CreateEmployeeDto> {
  readonly id: string;
}
