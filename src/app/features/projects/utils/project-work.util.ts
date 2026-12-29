import type {
  ProjectActivityEvent,
  ProjectTask,
  ProjectTaskPriority,
  ProjectTaskStatus,
  ProjectWork,
} from '../models/project.model';

const SHORT_MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'] as const;

/** Paleta de avatares compartida entre el equipo guardado y el directorio. */
export const TEAM_AVATAR_PALETTE: readonly { readonly bg: string; readonly text: string }[] = [
  { bg: '#e7f5ff', text: '#0d99ff' },
  { bg: '#e6f7f0', text: '#109b74' },
  { bg: '#f8efe2', text: '#8c6b3d' },
  { bg: '#f3f2fe', text: '#6155e5' },
];

export const UNASSIGNED_LABEL = 'Sin asignar';

/** Equipo, tareas y actividad tal como los devuelve `api-stos`. */
export interface ProjectWorkDto {
  readonly team: readonly {
    readonly id: string;
    readonly userId: string | null;
    readonly name: string;
    readonly role: string;
    readonly taskCount: number;
  }[];
  readonly invitations: readonly {
    readonly id: string;
    readonly email: string;
    readonly role: string;
    readonly expired: boolean;
  }[];
  readonly tasks: readonly {
    readonly id: string;
    readonly name: string;
    readonly memberId: string | null;
    readonly assignee: string | null;
    readonly areaId: string | null;
    readonly areaName: string | null;
    readonly dueDate: string;
    readonly status: ProjectTaskStatus;
    readonly priority: ProjectTaskPriority;
    readonly description: string | null;
    readonly estimatedMinutes: number | null;
  }[];
  readonly activities: readonly {
    readonly id: string;
    readonly type: ProjectActivityEvent['type'];
    readonly title: string;
    readonly detail: string;
    readonly createdAt: string;
  }[];
}

export function toProjectWork(dto: ProjectWorkDto): ProjectWork {
  return {
    team: dto.team.map((member, index) => {
      const palette = TEAM_AVATAR_PALETTE[index % TEAM_AVATAR_PALETTE.length];
      return {
        id: member.id,
        userId: member.userId ?? undefined,
        name: member.name,
        initials: extractInitials(member.name),
        role: member.role,
        taskCount: member.taskCount,
        colorBg: palette.bg,
        colorText: palette.text,
      };
    }),
    invitations: dto.invitations,
    tasks: dto.tasks.map((task) => ({
      id: task.id,
      name: task.name,
      memberId: task.memberId ?? undefined,
      assignee: task.assignee ?? UNASSIGNED_LABEL,
      dueDate: formatShortDueDate(task.dueDate),
      dueDateIso: task.dueDate,
      status: task.status,
      description: task.description ?? undefined,
      areaId: task.areaId ?? undefined,
      areaName: task.areaName ?? undefined,
      priority: task.priority,
      estimatedMinutes: task.estimatedMinutes ?? undefined,
    })),
    activities: dto.activities.map((event) => ({
      id: event.id,
      type: event.type,
      title: event.title,
      detail: [event.detail, formatTimestamp(new Date(event.createdAt))].filter(Boolean).join(' · '),
    })),
  };
}

export function taskMetrics(tasks: readonly ProjectTask[]) {
  const count = (status: ProjectTaskStatus) => tasks.filter((t) => t.status === status).length;
  return {
    tasksTotal: tasks.length,
    tasksCompleted: count('completed'),
    tasksInProgress: count('in_progress'),
    tasksPending: count('pending'),
  };
}

export function extractInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatShortDueDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate || 'Por definir';
  const [, month, day] = parts;
  return `${String(day).padStart(2, '0')} ${SHORT_MONTHS[month - 1] ?? 'Mes'}`;
}

/** Fecha y hora locales: «28 Dic 2026, 21:03». */
function formatTimestamp(date: Date): string {
  const two = (value: number) => String(value).padStart(2, '0');
  return `${two(date.getDate())} ${SHORT_MONTHS[date.getMonth()]} ${date.getFullYear()}, ${two(date.getHours())}:${two(date.getMinutes())}`;
}
