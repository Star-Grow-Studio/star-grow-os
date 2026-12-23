import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';

import {
  FilterDrawerComponent,
  IconComponent,
  OperaMetricCardComponent,
  SelectComponent,
  SkeletonComponent,
  type FilterGroup,
  type FilterState,
  type SelectOption,
} from '@shared/components';
import { ProjectArchiveModalComponent } from '../../components/project-archive-modal/project-archive-modal.component';
import {
  PROJECT_STATUSES,
  PROJECT_STATUS_LABELS,
  type ProjectItem,
  type ProjectSortField,
  type ProjectStatus,
} from '../../models/project.model';
import { ProjectDatePipe } from '../../pipes/project-date.pipe';
import { ProjectsService } from '../../services/projects.service';
import { ProjectPermissionsService } from '../../services/project-permissions.service';

const ALL = 'all';
const SEARCH_DEBOUNCE_MS = 300;

type EmptyKind = 'loading' | 'error' | 'no-results' | 'out-of-range' | 'none';

interface FilterChip {
  readonly key: 'search' | 'client' | 'owner' | 'status';
  readonly label: string;
  readonly value: string;
}

/** Posición en pantalla del menú de acciones (fixed: ningún contenedor con scroll lo recorta). */
interface ActionMenuPosition {
  readonly top: number | null;
  readonly bottom: number | null;
  readonly right: number;
}

const ACTION_MENU_HEIGHT = 230;

@Component({
  selector: 'sg-projects-list-page',
  standalone: true,
  host: {
    '(window:resize)': 'closeActionMenu()',
    '(document:keydown.escape)': 'closeActionMenu()',
  },
  imports: [
    CommonModule,
    RouterLink,
    FormsModule,
    IconComponent,
    SkeletonComponent,
    FilterDrawerComponent,
    OperaMetricCardComponent,
    SelectComponent,
    ProjectArchiveModalComponent,
    ProjectDatePipe,
  ],
  templateUrl: './projects-list.page.html',
  styleUrl: './projects-list.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectsListPage {
  protected readonly permissions = inject(ProjectPermissionsService);
  private readonly router = inject(Router);
  private readonly projectsService = inject(ProjectsService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly skeletonRows = [1, 2, 3, 4, 5] as const;
  protected readonly kpis = this.projectsService.kpis;
  protected readonly summary = this.projectsService.summary;
  protected readonly projects = this.projectsService.projects;
  protected readonly total = this.projectsService.total;
  protected readonly query = this.projectsService.query;

  protected readonly isLoading = computed(() => this.projectsService.state() === 'loading');
  protected readonly hasError = computed(() => this.projectsService.state() === 'error');
  protected readonly isEmpty = computed(
    () => this.projectsService.state() === 'ready' && this.projects().length === 0,
  );

  // El servidor es la fuente de verdad de los filtros: la interfaz solo los refleja.
  protected readonly searchQuery = signal(this.projectsService.query().search ?? '');
  protected readonly selectedClient = computed(() => this.query().client ?? ALL);
  protected readonly selectedOwner = computed(() => this.query().owner ?? ALL);
  protected readonly selectedStatus = computed(() => this.query().status ?? ALL);
  protected readonly hasActiveFilters = computed(
    () =>
      !!this.query().search?.trim() ||
      this.selectedClient() !== ALL ||
      this.selectedOwner() !== ALL ||
      this.selectedStatus() !== ALL,
  );

  /** Filtros activos como etiquetas quitables, para explicar por qué no hay resultados. */
  protected readonly activeFilterChips = computed<readonly FilterChip[]>(() => {
    const { search, client, owner, status } = this.query();
    const chips: FilterChip[] = [];
    if (search?.trim()) chips.push({ key: 'search', label: 'Búsqueda', value: `“${search.trim()}”` });
    if (client) chips.push({ key: 'client', label: 'Cliente', value: client });
    if (owner) chips.push({ key: 'owner', label: 'Responsable', value: owner });
    if (status) chips.push({ key: 'status', label: 'Estado', value: PROJECT_STATUS_LABELS[status] });
    return chips;
  });

  /**
   * Qué mostrar cuando la tabla no tiene filas. Distinguir los casos evita mensajes
   * equivocados (p. ej. "aún no hay proyectos" cuando solo se pasó de la última página).
   */
  protected readonly emptyKind = computed<EmptyKind | null>(() => {
    if (this.projects().length > 0) return null;
    if (this.isLoading()) return 'loading';
    if (this.hasError()) return 'error';
    if (this.hasActiveFilters()) return 'no-results';
    if (this.total() > 0) return 'out-of-range';
    return 'none';
  });

  /** Portafolio vacío y sin filtros: no tiene sentido mostrar buscador, filtros ni paginador. */
  protected readonly isPristineEmpty = computed(() => this.emptyKind() === 'none');

  // Filter drawer
  protected readonly isFilterDrawerOpen = signal(false);

  // Action menu
  protected readonly activeMenuProjectId = signal<string | null>(null);
  protected readonly actionMenuPosition = signal<ActionMenuPosition | null>(null);
  private readonly closeMenuOnScroll = (): void => {
    if (this.activeMenuProjectId()) this.closeActionMenu();
  };

  // Archivado
  protected readonly archiveTarget = signal<ProjectItem | null>(null);
  protected readonly isArchiving = signal(false);

  private readonly search$ = new Subject<string>();

  protected readonly statusSelectOptions: readonly SelectOption[] = [
    { value: ALL, label: 'Todos los estados' },
    ...PROJECT_STATUSES.map((value) => ({ value, label: PROJECT_STATUS_LABELS[value] })),
  ];

  protected readonly clientSelectOptions = computed(() =>
    this.facetOptions(this.projectsService.facets().clients, this.selectedClient(), 'Todos los clientes'),
  );

  protected readonly ownerSelectOptions = computed(() =>
    this.facetOptions(this.projectsService.facets().owners, this.selectedOwner(), 'Todos los responsables'),
  );

  protected readonly filterGroups = computed<readonly FilterGroup[]>(() => {
    const { clients, owners } = this.projectsService.facets();
    return [
      {
        id: 'status',
        label: 'Estado del proyecto',
        placeholder: 'Selecciona estado',
        isDropdown: true,
        options: PROJECT_STATUSES.map((id) => ({ id, label: PROJECT_STATUS_LABELS[id] })),
      },
      {
        id: 'owner',
        label: 'Responsable',
        placeholder: 'Selecciona responsable',
        isDropdown: true,
        options: owners.map((id) => ({ id, label: id })),
      },
      {
        id: 'client',
        label: 'Cliente',
        placeholder: 'Selecciona cliente',
        isDropdown: true,
        options: clients.map((id) => ({ id, label: id })),
      },
    ];
  });

  protected readonly activeFilters = computed<FilterState>(() => {
    const { status, owner, client } = this.query();
    return {
      ...(status ? { status: [status] } : {}),
      ...(owner ? { owner: [owner] } : {}),
      ...(client ? { client: [client] } : {}),
    };
  });

  // Paginación
  protected readonly rangeFrom = computed(() => (this.total() === 0 ? 0 : this.query().offset + 1));
  protected readonly rangeTo = computed(() => this.query().offset + this.projects().length);
  protected readonly canGoPrev = computed(() => this.query().offset > 0);
  protected readonly canGoNext = computed(() => this.rangeTo() < this.total());

  constructor() {
    // Captura: también cierra el menú cuando se desplaza la tabla o el contenedor del layout.
    document.addEventListener('scroll', this.closeMenuOnScroll, { capture: true, passive: true });
    this.destroyRef.onDestroy(() =>
      document.removeEventListener('scroll', this.closeMenuOnScroll, { capture: true }),
    );
    this.search$
      .pipe(
        debounceTime(SEARCH_DEBOUNCE_MS),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((search) => this.projectsService.load({ search: search || undefined }));

    // Mantiene el filtro y la página al volver desde el detalle.
    this.projectsService.refresh();
    this.projectsService.loadOverview();
  }

  // ── Filtros y orden ────────────────────────────────────────────────────────

  protected onSearchChanged(value: string): void {
    this.searchQuery.set(value);
    this.search$.next(value.trim());
  }

  protected onClientChanged(value: string): void {
    this.projectsService.load({ client: value === ALL ? undefined : value });
  }

  protected onOwnerChanged(value: string): void {
    this.projectsService.load({ owner: value === ALL ? undefined : value });
  }

  protected onStatusChanged(value: string): void {
    this.projectsService.load({ status: value === ALL ? undefined : (value as ProjectStatus) });
  }

  protected handleFilterApplied(filters: FilterState): void {
    this.projectsService.load({
      status: filters['status']?.[0] as ProjectStatus | undefined,
      owner: filters['owner']?.[0],
      client: filters['client']?.[0],
    });
  }

  /** Quita un solo filtro, conservando los demás. */
  protected removeFilter(key: FilterChip['key']): void {
    if (key === 'search') this.searchQuery.set('');
    this.projectsService.load({ [key]: undefined });
  }

  protected goToFirstPage(): void {
    this.projectsService.load({ offset: 0 });
  }

  protected clearFilters(): void {
    this.searchQuery.set('');
    this.projectsService.load({
      search: undefined,
      status: undefined,
      client: undefined,
      owner: undefined,
    });
  }

  protected toggleSort(field: ProjectSortField): void {
    const { sortBy, sortDir } = this.query();
    const sameField = sortBy === field;
    this.projectsService.load({ sortBy: field, sortDir: sameField && sortDir === 'asc' ? 'desc' : 'asc' });
  }

  protected ariaSort(field: ProjectSortField): 'ascending' | 'descending' | 'none' {
    const { sortBy, sortDir } = this.query();
    if (sortBy !== field) return 'none';
    return sortDir === 'asc' ? 'ascending' : 'descending';
  }

  protected isSortedBy(field: ProjectSortField): boolean {
    return this.query().sortBy === field;
  }

  protected isSortAscending(): boolean {
    return this.query().sortDir === 'asc';
  }

  // ── Paginación ─────────────────────────────────────────────────────────────

  protected prevPage(): void {
    const { offset, limit } = this.query();
    this.projectsService.load({ offset: Math.max(0, offset - limit) });
  }

  protected nextPage(): void {
    const { offset, limit } = this.query();
    this.projectsService.load({ offset: offset + limit });
  }

  protected retry(): void {
    this.projectsService.refresh();
    this.projectsService.loadOverview();
  }

  // ── Interacción ────────────────────────────────────────────────────────────

  protected openFilterDrawer(): void {
    this.isFilterDrawerOpen.set(true);
  }

  protected closeFilterDrawer(): void {
    this.isFilterDrawerOpen.set(false);
  }

  protected toggleActionMenu(projectId: string, event: Event): void {
    event.stopPropagation();
    if (this.activeMenuProjectId() === projectId) {
      this.closeActionMenu();
      return;
    }
    // Se ancla al botón con coordenadas de pantalla; abre hacia arriba si abajo no cabe.
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const right = Math.max(8, window.innerWidth - rect.right);
    const fitsBelow = rect.bottom + 4 + ACTION_MENU_HEIGHT <= window.innerHeight;
    this.actionMenuPosition.set(
      fitsBelow
        ? { top: rect.bottom + 4, bottom: null, right }
        : { top: null, bottom: window.innerHeight - rect.top + 4, right },
    );
    this.activeMenuProjectId.set(projectId);
  }

  protected closeActionMenu(): void {
    this.activeMenuProjectId.set(null);
    this.actionMenuPosition.set(null);
  }

  protected navigateToDetail(projectId: string): void {
    this.closeActionMenu();
    this.router.navigate(['/app/projects', projectId]);
  }

  protected navigateToAreas(projectId: string, event?: Event): void {
    event?.stopPropagation();
    this.closeActionMenu();
    this.router.navigate(['/app/projects', projectId, 'areas']);
  }

  protected triggerEdit(projectId: string, event: Event): void {
    event.stopPropagation();
    this.closeActionMenu();
    this.router.navigate(['/app/projects', projectId], { queryParams: { edit: 1 } });
  }

  protected triggerAssign(projectId: string, event: Event): void {
    event.stopPropagation();
    this.closeActionMenu();
    this.router.navigate(['/app/assignments'], { queryParams: { projectId } });
  }

  protected navigateToNew(): void {
    this.router.navigate(['/app/projects/new']);
  }

  // ── Archivar ───────────────────────────────────────────────────────────────

  protected triggerArchive(project: ProjectItem, event: Event): void {
    event.stopPropagation();
    this.closeActionMenu();
    this.archiveTarget.set(project);
  }

  protected cancelArchive(): void {
    this.archiveTarget.set(null);
  }

  protected confirmArchive(): void {
    const target = this.archiveTarget();
    if (!target || this.isArchiving()) return;

    this.isArchiving.set(true);
    this.projectsService.archive(target.id).subscribe({
      next: () => {
        this.isArchiving.set(false);
        this.archiveTarget.set(null);
        // Si se vació la última página, retrocede una; si no, repone el hueco.
        const { offset, limit } = this.query();
        const emptiedPage = this.projects().length === 0 && offset > 0;
        if (emptiedPage) this.projectsService.load({ offset: Math.max(0, offset - limit) });
        else this.projectsService.refresh();
      },
      // El interceptor ya avisó del error; el modal se mantiene abierto para reintentar.
      error: () => this.isArchiving.set(false),
    });
  }

  // ── Presentación ───────────────────────────────────────────────────────────

  protected getStatusLabel(status: ProjectStatus): string {
    return PROJECT_STATUS_LABELS[status];
  }

  protected getStatusClass(status: ProjectStatus): string {
    return `status-badge--${status.replace('_', '-')}`;
  }

  /** Opciones de un filtro; conserva la seleccionada aunque ya no figure en las facetas. */
  private facetOptions(
    values: readonly string[],
    selected: string,
    allLabel: string,
  ): readonly SelectOption[] {
    const known = selected !== ALL && !values.includes(selected) ? [selected, ...values] : values;
    return [{ value: ALL, label: allLabel }, ...known.map((value) => ({ value, label: value }))];
  }
}
