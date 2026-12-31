export const PROJECT_STATUSES = ['in_progress', 'completed', 'not_started', 'cancelled'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

/** Etiqueta visible de cada estado. Única fuente para tablas, filtros y formularios. */
export const PROJECT_STATUS_LABELS: Readonly<Record<ProjectStatus, string>> = {
  in_progress: 'En curso',
  completed: 'Completado',
  not_started: 'Sin iniciar',
  cancelled: 'Cancelado',
};

export interface ProjectSummaryKPIs {
  readonly totalProjects: number;
  readonly completedCount: number;
  readonly completedPercentage: number;
  readonly attentionCount: number;
  readonly attentionDetail: string;
}

export type ProjectTaskStatus = 'in_progress' | 'pending' | 'completed';
export type ProjectTaskPriority = 'high' | 'medium' | 'low';

export interface ProjectTask {
  readonly id: string;
  readonly name: string;
  readonly assignee: string;
  /** Integrante del equipo responsable; sin él, la tarea está sin asignar. */
  readonly memberId?: string;
  readonly dueDate: string;
  readonly dueDateIso?: string;
  readonly status: ProjectTaskStatus;
  readonly description?: string;
  readonly areaId?: string;
  readonly areaName?: string;
  readonly priority?: ProjectTaskPriority;
  readonly estimatedMinutes?: number;
}

/** Datos del formulario de una tarea, al crearla o al editarla. */
export interface CreateProjectTaskDto {
  readonly name: string;
  /** Nombre a mostrar; quien manda es `memberId` o `userId`. */
  readonly assignee: string;
  readonly memberId?: string;
  /** Usuario que aún no está en el equipo: se incorpora al asignarle la tarea. */
  readonly userId?: string;
  readonly dueDateIso: string;
  readonly status: ProjectTaskStatus;
  readonly description?: string;
  readonly areaId?: string;
  readonly areaName?: string;
  readonly priority?: ProjectTaskPriority;
  readonly estimatedMinutes?: number;
}

export interface ProjectPhoto {
  readonly id: string;
  readonly code: string;
  /** Área o subárea vinculada; sin ella la foto es general. */
  readonly areaId?: string;
  /** Nombre a mostrar. */
  readonly area: string;
  readonly date: string;
  readonly imageUrl: string;
  readonly caption?: string;
  readonly uploadedBy?: string;
  readonly fileName?: string;
  readonly sizeLabel?: string;
}

export interface CreateProjectPhotoDto {
  readonly areaId?: string;
  readonly imageUrl: string;
  readonly caption?: string;
  readonly fileName?: string;
  readonly sizeLabel?: string;
  readonly uploadedBy?: string;
}

export interface ProjectTeamMember {
  readonly id: string;
  /** Sin él, es una persona externa sin cuenta. */
  readonly userId?: string;
  readonly name: string;
  readonly initials: string;
  readonly role: string;
  readonly taskCount: number;
  readonly colorBg?: string;
  readonly colorText?: string;
}

export interface SaveProjectTeamMemberDto {
  /** Integrante que ya estaba. */
  readonly id?: string;
  readonly userId?: string;
  readonly name: string;
  readonly role: string;
}

export interface ProjectActivityEvent {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  readonly type: 'photo' | 'task_completed' | 'task_updated' | 'assignment';
}

/** Persona invitada por correo. No es del equipo hasta que acepta. */
export interface ProjectTeamInvitation {
  readonly id: string;
  readonly email: string;
  readonly role: string;
  readonly expired: boolean;
}

/** Cargo de un proyecto. No da permisos: eso es el rol de la cuenta. */
export interface ProjectRole {
  readonly id: string;
  readonly name: string;
  readonly active: boolean;
  /** Integrantes e invitaciones pendientes que lo tienen. */
  readonly people: number;
}

/** Lo que se gestiona dentro de un proyecto, además de sus datos, áreas y fotos. */
export interface ProjectWork {
  readonly team: readonly ProjectTeamMember[];
  readonly invitations: readonly ProjectTeamInvitation[];
  readonly tasks: readonly ProjectTask[];
  readonly activities: readonly ProjectActivityEvent[];
}

export interface ProjectItem {
  /** Lo que el usuario puede hacer en él. Lo informa el detalle de la API, no el listado. */
  readonly actions?: readonly string[];
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly client: string;
  readonly owner: string;
  /** Correo del responsable (destino de las notificaciones). Opcional. */
  readonly ownerEmail?: string;
  readonly status: ProjectStatus;
  /** El escrito a mano o, si no hay, el calculado con el trabajo hecho. */
  readonly progress: number;
  readonly progressManual?: boolean;
  readonly progressAuto?: number;
  /** Actividades y asignaciones completadas y totales, sin las canceladas. */
  readonly workDone?: number;
  readonly workTotal?: number;
  /** Fecha ISO `YYYY-MM-DD` (sin zona horaria). Para mostrarla, usar `sgProjectDate`. */
  readonly startDate: string;
  /** Fecha ISO `YYYY-MM-DD` (sin zona horaria). */
  readonly endDate: string;
  readonly description?: string;
  readonly tasksTotal?: number;
  readonly tasksCompleted?: number;
  readonly tasksInProgress?: number;
  readonly tasksPending?: number;
  readonly tasks?: readonly ProjectTask[];
  readonly photos?: readonly ProjectPhoto[];
  readonly team?: readonly ProjectTeamMember[];
  readonly invitations?: readonly ProjectTeamInvitation[];
  readonly activities?: readonly ProjectActivityEvent[];
}

// ── Contrato del CRUD ────────────────────────────────────────────────────────

export type ProjectSortField =
  | 'createdAt'
  | 'name'
  | 'code'
  | 'client'
  | 'owner'
  | 'status'
  | 'progress'
  | 'startDate'
  | 'endDate';

export type SortDirection = 'asc' | 'desc';

/** Parámetros del listado. Los filtros se resuelven en el servidor. */
export interface ProjectListQuery {
  readonly search?: string;
  readonly status?: ProjectStatus;
  readonly client?: string;
  readonly owner?: string;
  readonly sortBy?: ProjectSortField;
  readonly sortDir?: SortDirection;
  readonly limit: number;
  readonly offset: number;
}

export interface ProjectPage {
  readonly items: readonly ProjectItem[];
  /** Total de proyectos que cumplen el filtro (no solo los de esta página). */
  readonly total: number;
  readonly limit: number;
  readonly offset: number;
}

export interface ProjectsSummary {
  readonly total: number;
  readonly completed: number;
  readonly completedPercentage: number;
  /** Proyectos abiertos con trabajo vencido. */
  readonly attention: number;
  readonly byStatus: Readonly<Record<ProjectStatus, number>>;
}

export interface ProjectFacets {
  readonly clients: readonly string[];
  readonly owners: readonly string[];
}

export interface CreateProjectInput {
  readonly code: string;
  readonly name: string;
  readonly client: string;
  readonly owner: string;
  readonly ownerEmail?: string;
  readonly status?: ProjectStatus;
  readonly progress?: number;
  /** `true` fija `progress`; `false` lo calcula con el trabajo hecho. */
  readonly progressManual?: boolean;
  readonly startDate: string;
  readonly endDate: string;
  readonly description?: string;
}

/** Parcial: lo no enviado no cambia. `description: null` y `ownerEmail: null` los vacían. */
export type UpdateProjectInput = Partial<Omit<CreateProjectInput, 'description' | 'ownerEmail'>> & {
  readonly description?: string | null;
  /** `null` quita el correo. */
  readonly ownerEmail?: string | null;
};

export interface ArchivedProject {
  readonly id: string;
  readonly archivedAt: string;
}
