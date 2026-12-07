import { Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, forkJoin, map, of, switchMap, tap, type Observable } from 'rxjs';

import { StorageService, STORAGE_KEYS } from '@core/storage';

import type {
  ArchivedProject,
  CreateProjectInput,
  ProjectExtras,
  ProjectFacets,
  ProjectItem,
  ProjectListQuery,
  ProjectPage,
  ProjectSummaryKPIs,
  ProjectsSummary,
  UpdateProjectInput,
} from '../models/project.model';
import { ProjectPhotosService } from './project-photos.service';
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

/** Campos que la API aún no gestiona; se guardan en el cliente por id. */
const EXTRA_KEYS = [
  'tasksTotal',
  'tasksCompleted',
  'tasksInProgress',
  'tasksPending',
  'tasks',
  'team',
  'activities',
] as const satisfies readonly (keyof ProjectExtras)[];

type ExtrasById = Readonly<Record<string, ProjectExtras>>;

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
  private readonly storage = inject(StorageService, { optional: true });

  private readonly _items = signal<readonly ProjectItem[]>([]);
  private readonly _current = signal<ProjectItem | null>(null);
  private readonly _total = signal(0);
  private readonly _query = signal<ProjectListQuery>(DEFAULT_PROJECT_QUERY);
  private readonly _state = signal<ProjectsLoadState>('idle');
  private readonly _summary = signal<ProjectsSummary>(EMPTY_SUMMARY);
  private readonly _facets = signal<ProjectFacets>(EMPTY_FACETS);
  private readonly _extras = signal<ExtrasById>(this.loadExtras());
  private readonly loadRequests = new Subject<ProjectListQuery>();

  /** Proyectos de la página actual del listado. */
  readonly projects = computed(() => this._items().map((p) => this.withExtras(p)));
  /** Proyecto abierto en el detalle. */
  readonly current = computed(() => {
    const project = this._current();
    return project ? this.withExtras(project) : null;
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
      attentionDetail: `${attention} requieren seguimiento`,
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
    return this.api.get(id).pipe(tap((project) => this._current.set(project)));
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
        this.dropExtras(id);
        this.loadOverview();
      }),
    );
  }

  // ── Datos locales (aún sin API) ────────────────────────────────────────────

  /**
   * Aplica un cambio a tareas, fotos, equipo o actividad del proyecto. Esos datos no
   * viajan a `api-stos`: se guardan en el cliente por id hasta que se migren.
   */
  mutateProject(
    id: string,
    updater: (project: ProjectItem) => ProjectItem,
  ): ProjectItem | undefined {
    const base = this.getProjectById(id);
    if (!base) return undefined;

    const next = updater(base);
    if (next === base) return base;

    const extras = Object.fromEntries(EXTRA_KEYS.map((key) => [key, next[key]])) as ProjectExtras;
    this.saveExtras({ ...this._extras(), [id]: extras });
    return this.getProjectById(id);
  }

  /** Une los datos locales y las fotos del servidor (ya cargadas) al proyecto. */
  private withExtras(project: ProjectItem): ProjectItem {
    const extras = this._extras()[project.id];
    const photos = this.photos.photosOf(project.id);
    if (!extras && !photos) return project;
    return { ...project, ...extras, ...(photos ? { photos } : {}) };
  }

  private dropExtras(id: string): void {
    const { [id]: _removed, ...rest } = this._extras();
    this.saveExtras(rest);
  }

  private saveExtras(extras: ExtrasById): void {
    this._extras.set(extras);
    this.storage?.write(STORAGE_KEYS.projectExtras, extras);
  }

  private loadExtras(): ExtrasById {
    const stored = this.storage?.read<Record<string, ProjectExtras & { photos?: unknown }>>(
      STORAGE_KEYS.projectExtras,
    );
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return {};
    // Las fotos ya no se guardan aquí (viven en el servidor): se descartan las imágenes
    // base64 de versiones anteriores, que solo ocupaban el cupo del navegador.
    return Object.fromEntries(
      Object.entries(stored).map(([id, { photos: _legacy, ...rest }]) => [id, rest as ProjectExtras]),
    );
  }
}
