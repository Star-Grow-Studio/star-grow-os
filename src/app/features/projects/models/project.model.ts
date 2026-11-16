export type ProjectStatus = 'in_progress' | 'completed' | 'not_started' | 'cancelled';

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
  readonly dueDate: string;
  readonly dueDateIso?: string;
  readonly status: ProjectTaskStatus;
  readonly description?: string;
  readonly areaId?: string;
  readonly areaName?: string;
  readonly priority?: ProjectTaskPriority;
  readonly estimatedMinutes?: number;
}

export interface CreateProjectTaskDto {
  readonly name: string;
  readonly assignee: string;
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
  readonly area: string;
  readonly date: string;
  readonly imageUrl: string;
  readonly caption?: string;
  readonly uploadedBy?: string;
  readonly fileName?: string;
  readonly sizeLabel?: string;
}

export interface CreateProjectPhotoDto {
  readonly area: string;
  readonly imageUrl: string;
  readonly caption?: string;
  readonly fileName?: string;
  readonly sizeLabel?: string;
  readonly uploadedBy?: string;
}

export interface ProjectTeamMember {
  readonly id: string;
  readonly name: string;
  readonly initials: string;
  readonly role: string;
  readonly taskCount: number;
  readonly colorBg?: string;
  readonly colorText?: string;
}

export interface SaveProjectTeamMemberDto {
  readonly name: string;
  readonly role: string;
}

export interface ProjectActivityEvent {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  readonly type: 'photo' | 'task_completed' | 'assignment';
}

export interface ProjectItem {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly client: string;
  readonly owner: string;
  readonly status: ProjectStatus;
  readonly progress: number;
  readonly startDate: string;
  readonly endDate: string;
  readonly description?: string;
  readonly tasksTotal?: number;
  readonly tasksCompleted?: number;
  readonly tasksInProgress?: number;
  readonly tasksPending?: number;
  readonly tasks?: readonly ProjectTask[];
  readonly photos?: readonly ProjectPhoto[];
  readonly team?: readonly ProjectTeamMember[];
  readonly activities?: readonly ProjectActivityEvent[];
}
