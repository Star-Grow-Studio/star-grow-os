import { Injectable, inject, signal } from '@angular/core';
import { StorageService, STORAGE_KEYS } from '@core/storage';
import type { ProjectItem, ProjectSummaryKPIs } from '../models/project.model';

const MOCK_PROJECTS: readonly ProjectItem[] = [
  {
    id: 'p-1',
    code: 'P-1042',
    name: 'Conjunto Residencial Nuvolí 53',
    client: 'Grupo Nuvolí',
    owner: 'Carlos Pérez',
    status: 'in_progress',
    progress: 68,
    startDate: '02 Octubre, 2026',
    endDate: '30 Noviembre, 2026',
    description:
      'Coordinación y seguimiento de obra residencial, control de entregables y documentación para Grupo Nuvolí.',
    tasksTotal: 18,
    tasksCompleted: 12,
    tasksInProgress: 4,
    tasksPending: 2,
    tasks: [
      {
        id: 't-1',
        name: 'Validar planos de instalaciones',
        assignee: 'Laura Gómez',
        dueDate: '20 Oct',
        status: 'in_progress',
      },
      {
        id: 't-2',
        name: 'Revisar evidencias de cimentación',
        assignee: 'Carlos Pérez',
        dueDate: '22 Oct',
        status: 'pending',
      },
      {
        id: 't-3',
        name: 'Consolidar informe semanal',
        assignee: 'Andrés Ruiz',
        dueDate: '23 Oct',
        status: 'in_progress',
      },
      {
        id: 't-4',
        name: 'Aprobar cronograma de obra',
        assignee: 'Andrés Ruiz',
        dueDate: '16 Oct',
        status: 'completed',
      },
    ],
    photos: [
      {
        id: 'ph-1',
        code: 'FOT-024',
        area: 'Nivel 2',
        date: '27 Oct 2026 · 09:42',
        imageUrl: '/assets/images/auth/login-hero-preview.png',
      },
      {
        id: 'ph-2',
        code: 'FOT-023',
        area: 'Acceso principal',
        date: '26 Oct 2026 · 14:10',
        imageUrl: '/assets/images/auth/login-hero-card.png',
      },
      {
        id: 'ph-3',
        code: 'FOT-022',
        area: 'Nivel 1',
        date: '25 Oct 2026 · 11:05',
        imageUrl: '/assets/images/auth/login-hero-preview.png',
      },
    ],
    team: [
      {
        id: 'tm-1',
        name: 'Carlos Pérez',
        initials: 'CP',
        role: 'Responsable del proyecto',
        taskCount: 6,
        colorBg: '#e7f5ff',
        colorText: '#0d99ff',
      },
      {
        id: 'tm-2',
        name: 'Laura Gómez',
        initials: 'LG',
        role: 'Coordinación técnica',
        taskCount: 7,
        colorBg: '#e6f7f0',
        colorText: '#109b74',
      },
      {
        id: 'tm-3',
        name: 'Andrés Ruiz',
        initials: 'AR',
        role: 'Supervisión de obra',
        taskCount: 5,
        colorBg: '#f8efe2',
        colorText: '#8c6b3d',
      },
    ],
    activities: [
      {
        id: 'act-1',
        title: 'Laura Gómez tomó una fotografía',
        detail: 'FOT-024 · 27 Oct, 09:42',
        type: 'photo',
      },
      {
        id: 'act-2',
        title: 'Andrés Ruiz completó una tarea',
        detail: 'Aprobar cronograma de obra · 16 Oct, 17:30',
        type: 'task_completed',
      },
      {
        id: 'act-3',
        title: 'Carlos Pérez asignó una actividad',
        detail: 'Revisar cimentación · 15 Oct, 11:15',
        type: 'assignment',
      },
    ],
  },
  {
    id: 'p-2',
    code: 'P-1045',
    name: 'CC Portal Del Prado',
    client: 'Portal Del Prado S.A.S',
    owner: 'Laura Gómez',
    status: 'in_progress',
    progress: 0,
    startDate: '10 Octubre, 2026',
    endDate: '15 Diciembre, 2026',
    description: 'Ampliación zona comercial y mantenimiento preventivo estructural.',
    tasksTotal: 0,
    tasksCompleted: 0,
    tasksInProgress: 0,
    tasksPending: 0,
    tasks: [],
    photos: [],
    team: [],
    activities: [],
  },
  {
    id: 'p-3',
    code: 'P-1038',
    name: 'Torre Empresarial',
    client: 'Inversiones Metropolitanas',
    owner: 'Andrés Ruiz',
    status: 'completed',
    progress: 100,
    startDate: '01 Jul',
    endDate: '15 Sep',
    description: 'Remodelación de acabados y puesta en marcha de sistemas contra incendio.',
    tasksTotal: 24,
    tasksCompleted: 24,
    tasksInProgress: 0,
    tasksPending: 0,
  },
  {
    id: 'p-4',
    code: 'P-1050',
    name: 'Teatro Amira de la Rosa',
    client: 'Secretaría de Cultura',
    owner: 'Carlos Pérez',
    status: 'in_progress',
    progress: 15,
    startDate: '20 Oct',
    endDate: '30 Ene',
    description: 'Restauración arquitectónica y aislamiento acústico.',
    tasksTotal: 30,
    tasksCompleted: 4,
    tasksInProgress: 6,
    tasksPending: 20,
  },
  {
    id: 'p-5',
    code: 'P-1052',
    name: 'Hospital Barranquilla',
    client: 'Red Hospitalaria Distrital',
    owner: 'Laura Gómez',
    status: 'not_started',
    progress: 0,
    startDate: '01 Nov',
    endDate: '28 Feb',
    description: 'Adecuación de nueva ala de consulta externa y salas de cirugía.',
    tasksTotal: 15,
    tasksCompleted: 0,
    tasksInProgress: 0,
    tasksPending: 15,
  },
];

@Injectable({
  providedIn: 'root',
})
export class ProjectsService {
  private readonly storage = this.resolveStorage();
  private readonly _projects = signal<readonly ProjectItem[]>(this.loadInitialProjects());
  readonly projects = this._projects.asReadonly();

  readonly kpis = signal<ProjectSummaryKPIs>(this.computeKPIs(this._projects()));

  getProjectById(id: string): ProjectItem | undefined {
    return this._projects().find((p) => p.id === id);
  }

  addProject(newProject: Omit<ProjectItem, 'id'>): ProjectItem {
    const created: ProjectItem = {
      ...newProject,
      id: `p-${Date.now()}`,
      tasksTotal: newProject.tasksTotal ?? 0,
      tasksCompleted: newProject.tasksCompleted ?? 0,
      tasksInProgress: newProject.tasksInProgress ?? 0,
      tasksPending: newProject.tasksPending ?? 0,
    };

    this._projects.update((current) => [created, ...current]);
    this.persistAndRefresh();
    return created;
  }

  updateProject(id: string, updates: Partial<ProjectItem>): ProjectItem | undefined {
    return this.mutateProject(id, (p) => ({ ...p, ...updates }));
  }

  mutateProject(
    id: string,
    updater: (project: ProjectItem) => ProjectItem,
  ): ProjectItem | undefined {
    let updated: ProjectItem | undefined;
    this._projects.update((current) =>
      current.map((p) => {
        if (p.id !== id) return p;
        const next = updater(p);
        if (next !== p) {
          updated = next;
        }
        return next;
      }),
    );

    if (updated) {
      this.persistAndRefresh();
    }
    return updated;
  }

  private persistAndRefresh(): void {
    this.storage?.write(STORAGE_KEYS.projects, this._projects());
    this.kpis.set(this.computeKPIs(this._projects()));
  }

  private computeKPIs(all: readonly ProjectItem[]): ProjectSummaryKPIs {
    const completed = all.filter((p) => p.status === 'completed').length;
    const attention = all.filter((p) => p.status === 'not_started' || p.status === 'cancelled').length;

    return {
      totalProjects: all.length,
      completedCount: completed,
      completedPercentage: all.length > 0 ? Math.round((completed / all.length) * 100) : 0,
      attentionCount: attention,
      attentionDetail: `${attention} requieren seguimiento`,
    };
  }

  private resolveStorage(): StorageService | null {
    try {
      return inject(StorageService, { optional: true });
    } catch {
      return null;
    }
  }

  private loadInitialProjects(): readonly ProjectItem[] {
    const stored = this.storage?.read<readonly ProjectItem[]>(STORAGE_KEYS.projects);
    if (Array.isArray(stored) && stored.length > 0 && stored.every((item) => typeof item?.id === 'string')) {
      return stored;
    }
    return MOCK_PROJECTS;
  }
}
