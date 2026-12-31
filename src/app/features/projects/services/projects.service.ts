import { Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, forkJoin, map, of, switchMap, tap, type Observable } from 'rxjs';

import type {
  ArchivedProject,
  CreateProjectInput,
  ProjectFacets,
  ProjectItem,
  ProjectListQuery,
  ProjectPage,
  ProjectSummaryKPIs,
  ProjectsSummary,
  UpdateProjectInput,
} from '../models/project.model';
import { ProjectPhotosService } from './project-photos.service';
import { taskMetrics } from '../utils/project-work.util';
import { ProjectWorkService } from './project-work.service';
import { ProjectsApi } from './projects-api';

export type ProjectsLoadState = 'idle' | 'loading' | 'ready' | 'error';

export const DEFAULT_PROJECT_QUERY: ProjectListQuery = {
  sortBy: 'createdAt',
  sortDir: 'desc',
  limit: 20,
  offset: 0,
};

const EMPTY_SUMMARY: ProjectsSummary = {
  total: 0,
  completed: 0,
  completedPercentage: 0,
  attention: 0,
  byStatus: { in_progress: 0, completed: 0, not_started: 0, cancelled: 0 },
};
const EMPTY_FACETS: ProjectFacets = { clients: [], owners: [] };

/**
 * Estado y casos de uso de proyectos.
 *
 * Fachada reactiva sobre el puerto `ProjectsApi`: las páginas leen signals y llaman a
 * métodos; no conocen HTTP ni mocks. El listado se pide al servidor (filtros, orden y
 * paginación); aquí solo se guarda el resultado.
 */
@Injectable({ providedIn: 'root' })
export class ProjectsService {
  private readonly api = inject(ProjectsApi);
  private readonly photos = inject(ProjectPhotosService);
  private readonly work = inject(ProjectWorkService);

  private readonly _items = signal<readonly ProjectItem[]>([]);
  private readonly _current = signal<ProjectItem | null>(null);
  private readonly _total = signal(0);
  private readonly _query = signal<ProjectListQuery>(DEFAULT_PROJECT_QUERY);
  private readonly _state = signal<ProjectsLoadState>('idle');
  private readonly _summary = signal<ProjectsSummary>(EMPTY_SUMMARY);
  private readonly _facets = signal<ProjectFacets>(EMPTY_FACETS);
  private readonly loadRequests = new Subject<ProjectListQuery>();

  /** Proyectos de la página actual del listado. */
  readonly projects = computed(() => this._items().map((p) => this.withDetail(p)));
  /** Proyecto abierto en el detalle. */
  readonly current = computed(() => {
    const project = this._current();
    return project ? this.withDetail(project) : null;
  });
  /** Total que cumple los filtros actuales (no solo los de la página). */
  readonly total = this._total.asReadonly();
  readonly query = this._query.asReadonly();
  readonly state = this._state.asReadonly();
  readonly facets = this._facets.asReadonly();
  readonly summary = this._summary.asReadonly();
  readonly kpis = computed<ProjectSummaryKPIs>(() => {
    const { total, completed, completedPercentage, attention } = this._summary();
    return {
      totalProjects: total,
      completedCount: completed,
      completedPercentage,
      attentionCount: attention,
      attentionDetail: 'Con trabajo vencido',
    };
  });

  constructor() {
    // `switchMap` descarta la respuesta de una consulta si ya se lanzó otra más reciente
    // (escritura rápida en el buscador, cambios de filtro seguidos).
    this.loadRequests
      .pipe(
        tap(() => this._state.set('loading')),
        switchMap((query) =>
          this.api.list(query).pipe(
            tap((page) => {
              this._items.set(page.items);
              this._total.set(page.total);
            }),
            map(() => 'ready' as const),
            // El interceptor ya notificó el error; aquí solo se refleja en el estado.
            catchError(() => of('error' as const)),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((state) => this._state.set(state));
  }

  // ── Lectura ────────────────────────────────────────────────────────────────

  /**
   * Pide el listado aplicando `patch` sobre la consulta vigente. Al cambiar filtros u
   * orden vuelve a la primera página, salvo que `patch` indique `offset`.
   */
  load(patch: Partial<ProjectListQuery> = {}): void {
    const query: ProjectListQuery = {
      ...this._query(),
      ...patch,
      ...('offset' in patch ? {} : { offset: 0 }),
    };
    this._query.set(query);
    this.loadRequests.next(query);
  }

  /** Repite la consulta actual (p. ej. tras archivar o para reintentar). */
  refresh(): void {
    this.loadRequests.next(this._query());
  }

  /** KPIs y valores de los filtros. Se piden aparte del listado porque no dependen de él. */
  loadOverview(): void {
    forkJoin({ summary: this.api.summary(), facets: this.api.facets() })
      .pipe(catchError(() => of(null)))
      .subscribe((overview) => {
        if (!overview) return;
        this._summary.set(overview.summary);
        this._facets.set(overview.facets);
      });
  }

  /**
   * Consulta puntual que no toca el listado compartido. Para selectores y buscadores
   * auxiliares que no deben heredar (ni alterar) los filtros de la pantalla de proyectos.
   */
  search(query: ProjectListQuery): Observable<ProjectPage> {
    return this.api.list(query);
  }

  loadProject(id: string): Observable<ProjectItem> {
    // Sin el equipo y las tareas no se muestra el proyecto: se vería vacío y se podrían pisar.
    return forkJoin({ project: this.api.get(id), work: this.work.load(id) }).pipe(
      switchMap(({ project }) =>
        project.actions?.includes('projects:update') === false ? of(project) : this.work.importLegacy(id).pipe(map(() => project)),
      ),
      tap((project) => this._current.set(project)),
    );
  }

  /** Vuelve a pedir el proyecto abierto: su avance cambia con el trabajo. Si falla, queda el que había. */
  refreshCurrent(id: string): void {
    this.api
      .get(id)
      .pipe(catchError(() => of(null)))
      .subscribe((project) => {
        if (project && this._current()?.id === id) this._current.set(project);
      });
  }

  /** Busca primero en el detalle abierto y luego en la página del listado. */
  getProjectById(id: string): ProjectItem | undefined {
    const current = this.current();
    return current?.id === id ? current : this.projects().find((p) => p.id === id);
  }

  // ── Escritura ──────────────────────────────────────────────────────────────

  create(input: CreateProjectInput): Observable<ProjectItem> {
    return this.api.create(input).pipe(
      tap((created) => {
        this._current.set(created);
        this.loadOverview();
      }),
    );
  }

  update(id: string, input: UpdateProjectInput): Observable<ProjectItem> {
    return this.api.update(id, input).pipe(
      tap((updated) => {
        this._items.update((items) => items.map((p) => (p.id === id ? updated : p)));
        if (this._current()?.id === id) this._current.set(updated);
        this.loadOverview();
      }),
    );
  }

  archive(id: string): Observable<ArchivedProject> {
    return this.api.archive(id).pipe(
      tap(() => {
        const wasListed = this._items().some((p) => p.id === id);
        this._items.update((items) => items.filter((p) => p.id !== id));
        if (wasListed) this._total.update((total) => Math.max(0, total - 1));
        if (this._current()?.id === id) this._current.set(null);
        this.loadOverview();
      }),
    );
  }

  /** Une al proyecto su equipo, tareas, actividad y fotos, si ya se cargaron. */
  private withDetail(project: ProjectItem): ProjectItem {
    const work = this.work.workOf(project.id);
    const photos = this.photos.photosOf(project.id);
    if (!work && !photos) return project;
    return {
      ...project,
      ...(work ? { ...work, ...taskMetrics(work.tasks) } : {}),
      ...(photos ? { photos } : {}),
    };
  }
}
