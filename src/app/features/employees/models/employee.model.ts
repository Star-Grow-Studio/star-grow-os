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
  /** Cargo, si está en el equipo; sin él, solo consulta. */
  readonly position?: string | null;
}

/**
 * Entidad Colaborador (derivada de `tenant_users` + `projects_tenant_users`).
 */
export interface Employee {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly phone: string;
  /** Cargo en la empresa; vacío si no se ha escrito. */
  readonly jobTitle: string;
  /** El cargo como se muestra bajo el nombre. */
  readonly roleTitle: string;
  /** Grupos de permisos en los que está. */
  readonly groups: readonly { readonly id: string; readonly name: string; readonly isAdmin: boolean }[];
  readonly specialty: string;
  readonly status: EmployeeStatus;
  readonly assignedProjects: readonly EmployeeProjectRef[];
  /** Donde tiene asignaciones: también los ve. */
  readonly workProjects: readonly EmployeeProjectRef[];
  /** Su rol le deja ver todos, sin asignárselos. */
  readonly seesAllProjects: boolean;
  readonly activeAssignmentsCount: number;
  readonly completedAssignmentsCount: number;
  readonly completionRate: number; // Porcentaje 0 - 100
  readonly avatarUrl?: string;
  readonly joinedAt: string;
  readonly lastActiveAt: string | null;
  /** Sin labores asignadas todavía no hay un porcentaje que mostrar. */
  readonly totalAssignmentsCount: number;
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

/** Un colaborador nuevo entra por invitación: completa sus datos al aceptarla. */
export interface CreateEmployeeDto {
  readonly email: string;
  readonly groupIds: readonly string[];
}

/** Lo que se puede cambiar de una persona. Cada parte exige su propio permiso y viaja solo si cambió. */
export interface UpdateEmployeeDto {
  readonly id: string;
  readonly profile?: {
    readonly phone: string;
    readonly jobTitle: string;
    readonly specialty: string;
    readonly projectIds: readonly string[];
  };
  readonly groupIds?: readonly string[];
}
