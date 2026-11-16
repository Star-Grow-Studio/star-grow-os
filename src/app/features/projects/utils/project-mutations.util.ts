import type {
  CreateProjectPhotoDto,
  CreateProjectTaskDto,
  ProjectActivityEvent,
  ProjectItem,
  ProjectPhoto,
  ProjectTask,
  ProjectTaskStatus,
  ProjectTeamMember,
  SaveProjectTeamMemberDto,
} from '../models/project.model';

const SHORT_MONTHS = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
] as const;

const TEAM_AVATAR_PALETTE: readonly { readonly bg: string; readonly text: string }[] = [
  { bg: '#e7f5ff', text: '#0d99ff' },
  { bg: '#e6f7f0', text: '#109b74' },
  { bg: '#f8efe2', text: '#8c6b3d' },
  { bg: '#f3f2fe', text: '#6155e5' },
];

type TaskMetricFields = Pick<
  ProjectItem,
  'tasksTotal' | 'tasksCompleted' | 'tasksInProgress' | 'tasksPending' | 'progress'
>;

export function applyAddProjectTasks(
  project: ProjectItem,
  dtos: readonly CreateProjectTaskDto[],
): { readonly project: ProjectItem; readonly created: readonly ProjectTask[] } {
  if (dtos.length === 0) {
    return { project, created: [] };
  }

  const now = Date.now();
  const created: ProjectTask[] = dtos.map((dto, index) => ({
    id: `t-${now}-${index + 1}`,
    name: dto.name.trim(),
    assignee: dto.assignee.trim() || 'Sin asignar',
    dueDate: formatShortDueDate(dto.dueDateIso),
    dueDateIso: dto.dueDateIso,
    status: dto.status,
    description: dto.description?.trim() || undefined,
    areaId: dto.areaId || undefined,
    areaName: dto.areaName || undefined,
    priority: dto.priority ?? 'medium',
    estimatedMinutes: dto.estimatedMinutes,
  }));

  const prevTasks = project.tasks ?? [];
  const nextTasks = [...created, ...prevTasks];
  const counts = computeTaskMetrics(project, prevTasks, nextTasks, {
    added: created.map((t) => t.status),
  });
  const nextTeam = syncTeamWithTasks(project.team ?? [], created);
  const activity = createTasksActivity(created);

  return {
    created,
    project: {
      ...project,
      tasks: nextTasks,
      ...counts,
      team: nextTeam,
      activities: [activity, ...(project.activities ?? [])].slice(0, 12),
    },
  };
}

export function applyUpdateProjectTaskStatus(
  project: ProjectItem,
  taskId: string,
  nextStatus: ProjectTaskStatus,
): ProjectItem {
  const prevTasks = project.tasks ?? [];
  const target = prevTasks.find((t) => t.id === taskId);
  if (!target || target.status === nextStatus) {
    return project;
  }

  const nextTasks = prevTasks.map((t) =>
    t.id === taskId ? { ...t, status: nextStatus } : t,
  );
  const counts = computeTaskMetrics(project, prevTasks, nextTasks, {
    added: [nextStatus],
    removed: [target.status],
  });

  let nextActivities = project.activities ?? [];
  if (nextStatus === 'completed') {
    const completedEvent: ProjectActivityEvent = {
      id: nextActivityId(),
      title: `${target.assignee} completó una tarea`,
      detail: `${target.name} · ${formatTimestamp(false)}`,
      type: 'task_completed',
    };
    nextActivities = [completedEvent, ...nextActivities].slice(0, 12);
  }

  return {
    ...project,
    tasks: nextTasks,
    ...counts,
    activities: nextActivities,
  };
}

export function applyDeleteProjectTask(project: ProjectItem, taskId: string): ProjectItem {
  const prevTasks = project.tasks ?? [];
  const removed = prevTasks.find((t) => t.id === taskId);
  if (!removed) {
    return project;
  }

  const nextTasks = prevTasks.filter((t) => t.id !== taskId);
  const counts = computeTaskMetrics(project, prevTasks, nextTasks, {
    removed: [removed.status],
  });
  const nextTeam = (project.team ?? []).map((member) =>
    member.name === removed.assignee && member.taskCount > 0
      ? { ...member, taskCount: member.taskCount - 1 }
      : member,
  );

  return {
    ...project,
    tasks: nextTasks,
    ...counts,
    team: nextTeam,
  };
}

export function applyAddProjectPhotos(
  project: ProjectItem,
  dtos: readonly CreateProjectPhotoDto[],
): { readonly project: ProjectItem; readonly created: readonly ProjectPhoto[] } {
  if (dtos.length === 0) {
    return { project, created: [] };
  }

  const now = Date.now();
  const formattedDate = formatTimestamp(true);
  const existingPhotos = project.photos ?? [];
  let nextSeq = extractMaxPhotoSequence(existingPhotos);

  const created: ProjectPhoto[] = dtos.map((dto, idx) => {
    nextSeq += 1;
    return {
      id: `ph-${now}-${idx + 1}`,
      code: `FOT-${String(nextSeq).padStart(3, '0')}`,
      area: dto.area.trim() || 'Área general',
      date: formattedDate,
      imageUrl: dto.imageUrl,
      caption: dto.caption?.trim() || undefined,
      uploadedBy: dto.uploadedBy?.trim() || project.owner,
      fileName: dto.fileName,
      sizeLabel: dto.sizeLabel,
    };
  });

  const actor = created[0].uploadedBy || project.owner;
  const count = created.length;
  const activity: ProjectActivityEvent = {
    id: nextActivityId(),
    title: count === 1 ? `${actor} subió una fotografía` : `${actor} subió ${count} fotografías`,
    detail:
      count === 1
        ? `${created[0].code} (${created[0].area}) · ${formatTimestamp(false)}`
        : `${created[0].code}–${created[count - 1].code} · ${formatTimestamp(false)}`,
    type: 'photo',
  };

  return {
    created,
    project: {
      ...project,
      photos: [...created, ...existingPhotos],
      activities: [activity, ...(project.activities ?? [])].slice(0, 12),
    },
  };
}

export function applyDeleteProjectPhoto(project: ProjectItem, photoId: string): ProjectItem {
  const existingPhotos = project.photos ?? [];
  const nextPhotos = existingPhotos.filter((ph) => ph.id !== photoId);
  if (nextPhotos.length === existingPhotos.length) {
    return project;
  }

  return {
    ...project,
    photos: nextPhotos,
  };
}

export function applySaveProjectTeam(
  project: ProjectItem,
  members: readonly SaveProjectTeamMemberDto[],
): { readonly project: ProjectItem; readonly saved: readonly ProjectTeamMember[] } {
  const existingTeam = project.team ?? [];
  const tasks = project.tasks ?? [];
  const seen = new Set<string>();

  const saved = members
    .map((dto, index): ProjectTeamMember | null => {
      const name = dto.name.trim();
      if (!name || seen.has(name.toLowerCase())) return null;
      seen.add(name.toLowerCase());

      const existing = existingTeam.find((m) => m.name.toLowerCase() === name.toLowerCase());
      const assignedTasksCount = tasks.filter(
        (t) => t.assignee.toLowerCase() === name.toLowerCase(),
      ).length;
      const palette = TEAM_AVATAR_PALETTE[index % TEAM_AVATAR_PALETTE.length];

      return {
        id: existing?.id ?? `tm-${Date.now()}-${index + 1}`,
        name,
        initials: existing?.initials ?? extractInitials(name),
        role: dto.role.trim() || existing?.role || 'Colaborador de obra',
        taskCount: existing ? Math.max(existing.taskCount, assignedTasksCount) : assignedTasksCount,
        colorBg: existing?.colorBg ?? palette.bg,
        colorText: existing?.colorText ?? palette.text,
      };
    })
    .filter((item): item is ProjectTeamMember => item !== null);

  let nextActivities = project.activities ?? [];
  if (saved.length > 0 || existingTeam.length > 0) {
    const addedCount = saved.filter(
      (m) => !existingTeam.some((prev) => prev.name.toLowerCase() === m.name.toLowerCase()),
    ).length;

    const title =
      saved.length === 0
        ? 'Se actualizó el equipo del proyecto'
        : addedCount > 0
          ? `Se ${addedCount === 1 ? 'incorporó 1 integrante' : `incorporaron ${addedCount} integrantes`} al equipo`
          : `Equipo actualizado (${saved.length} integrantes)`;

    const detail =
      saved.length > 0
        ? `${saved.slice(0, 2).map((m) => m.name).join(', ')}${saved.length > 2 ? ` y ${saved.length - 2} más` : ''} · ${formatTimestamp(false)}`
        : formatTimestamp(false);

    const activity: ProjectActivityEvent = {
      id: nextActivityId(),
      title,
      detail,
      type: 'assignment',
    };
    nextActivities = [activity, ...nextActivities].slice(0, 12);
  }

  return {
    saved,
    project: {
      ...project,
      team: saved,
      activities: nextActivities,
    },
  };
}

function computeTaskMetrics(
  project: ProjectItem,
  prevTasks: readonly ProjectTask[],
  nextTasks: readonly ProjectTask[],
  delta: { readonly added?: readonly ProjectTaskStatus[]; readonly removed?: readonly ProjectTaskStatus[] },
): TaskMetricFields {
  const prevTotal = project.tasksTotal ?? prevTasks.length;

  if (prevTotal === prevTasks.length) {
    const total = nextTasks.length;
    const completed = nextTasks.filter((t) => t.status === 'completed').length;
    const inProgress = nextTasks.filter((t) => t.status === 'in_progress').length;
    const pending = nextTasks.filter((t) => t.status === 'pending').length;
    return {
      tasksTotal: total,
      tasksCompleted: completed,
      tasksInProgress: inProgress,
      tasksPending: pending,
      progress: total > 0 ? Math.round((completed / total) * 100) : 0,
    };
  }

  let completed = project.tasksCompleted ?? 0;
  let inProgress = project.tasksInProgress ?? 0;
  let pending = project.tasksPending ?? 0;

  for (const status of delta.added ?? []) {
    if (status === 'completed') completed += 1;
    else if (status === 'in_progress') inProgress += 1;
    else pending += 1;
  }

  for (const status of delta.removed ?? []) {
    if (status === 'completed') completed = Math.max(0, completed - 1);
    else if (status === 'in_progress') inProgress = Math.max(0, inProgress - 1);
    else pending = Math.max(0, pending - 1);
  }

  const addedLen = delta.added?.length ?? 0;
  const removedLen = delta.removed?.length ?? 0;
  const total = Math.max(0, prevTotal + addedLen - removedLen);

  return {
    tasksTotal: total,
    tasksCompleted: completed,
    tasksInProgress: inProgress,
    tasksPending: pending,
    progress: total > 0 ? Math.round((completed / total) * 100) : 0,
  };
}

function syncTeamWithTasks(
  currentTeam: readonly ProjectTeamMember[],
  addedTasks: readonly ProjectTask[],
): readonly ProjectTeamMember[] {
  const team = [...currentTeam];

  for (const task of addedTasks) {
    const assigneeName = task.assignee.trim();
    if (!assigneeName || assigneeName === 'Sin asignar') continue;

    const idx = team.findIndex((m) => m.name.toLowerCase() === assigneeName.toLowerCase());
    if (idx >= 0) {
      team[idx] = { ...team[idx], taskCount: team[idx].taskCount + 1 };
    } else {
      const palette = TEAM_AVATAR_PALETTE[team.length % TEAM_AVATAR_PALETTE.length];
      team.push({
        id: `tm-${Date.now()}-${team.length + 1}`,
        name: assigneeName,
        initials: extractInitials(assigneeName),
        role: 'Colaborador asignado',
        taskCount: 1,
        colorBg: palette.bg,
        colorText: palette.text,
      });
    }
  }

  return team;
}

function createTasksActivity(tasks: readonly ProjectTask[]): ProjectActivityEvent {
  const count = tasks.length;
  const first = tasks[0];
  return {
    id: nextActivityId(),
    title:
      count === 1
        ? `Nueva tarea creada: ${first.name}`
        : `Se agregaron ${count} tareas al proyecto`,
    detail:
      count === 1
        ? `${first.assignee} · ${formatTimestamp(false)}`
        : `Primera: ${first.name} · ${formatTimestamp(false)}`,
    type: 'assignment',
  };
}

function extractInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function extractMaxPhotoSequence(photos: readonly ProjectPhoto[]): number {
  let max = 0;
  for (const photo of photos) {
    const match = photo.code.match(/(\d+)$/);
    if (match) {
      const num = Number.parseInt(match[1], 10);
      if (!Number.isNaN(num) && num > max) {
        max = num;
      }
    }
  }
  return max;
}

function formatShortDueDate(isoDate: string): string {
  if (!isoDate) return 'Por definir';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return isoDate;
  }
  const [, month, day] = parts;
  return `${String(day).padStart(2, '0')} ${SHORT_MONTHS[month - 1] ?? 'Mes'}`;
}

function formatTimestamp(includeYear: boolean, date = new Date()): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = SHORT_MONTHS[date.getMonth()] ?? 'Mes';
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return includeYear
    ? `${day} ${month} ${date.getFullYear()} · ${hours}:${minutes}`
    : `${day} ${month}, ${hours}:${minutes}`;
}

function nextActivityId(): string {
  return `act-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
}
