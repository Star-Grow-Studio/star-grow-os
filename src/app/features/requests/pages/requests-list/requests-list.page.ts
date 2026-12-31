import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
  type Signal,
} from '@angular/core';
import { DateFormatService } from '@core/preferences/date-format.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule, DOCUMENT } from '@angular/common';
import { Router, RouterLink } from '@angular/router';

import { IconComponent } from '@shared/components/icon/icon.component';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';
import { BadgeComponent } from '@shared/components/badge/badge.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import { RequestsService, type CollaboratorOption } from '../../services/requests.service';
import type {
  ProjectPortalConfig,
  RequestCategory,
  RequestFilters,
  RequestItem,
  RequestKpis,
  RequestPriority,
  RequestStatus,
} from '../../models/request.model';
import {
  REQUEST_CATEGORY_LABELS,
  REQUEST_PRIORITY_LABELS,
  REQUEST_STATUS_MAP,
} from '../../models/request.model';
import { PortalConfigDrawerComponent } from '../../components/portal-config-drawer/portal-config-drawer.component';
import { ButtonComponent } from '@shared/components/button/button.component';
import {
  DropdownComponent,
  DropdownTriggerDirective,
} from '@shared/components/dropdown/dropdown.component';
import { SheetDragDirective } from '@shared/directives/sheet-drag.directive';

/** Filtros de la hoja móvil (el estado va en chips y la búsqueda arriba). */
type SheetFilterKey = 'project' | 'category' | 'assignee';

@Component({
  selector: 'sg-requests-list-page',
  standalone: true,
  imports: [SkeletonComponent, SheetDragDirective, DropdownComponent, DropdownTriggerDirective, ButtonComponent, 
    CommonModule,
    RouterLink,
    IconComponent,
    BadgeComponent,
    SelectComponent,
    PortalConfigDrawerComponent,
  ],
  templateUrl: './requests-list.page.html',
  styleUrl: './requests-list.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closeFilters()' },
})
export class RequestsListPage {
  private readonly dates = inject(DateFormatService);
  private readonly requestsService = inject(RequestsService);
  protected readonly loading = this.requestsService.loading;
  private readonly router = inject(Router);

  // Filtros reactivos
  readonly searchTerm = signal('');
  readonly projectFilter = signal<string>('all');
  readonly statusFilter = signal<RequestStatus | 'all'>('all');
  readonly categoryFilter = signal<RequestCategory | 'all'>('all');
  readonly assigneeFilter = signal<string>('all');

  // Estado del drawer de configuración de portal
  readonly isPortalDrawerOpen = signal(false);
  readonly selectedConfigProject = signal<string>('');

  readonly kpis: Signal<RequestKpis>;
  readonly allRequests: Signal<readonly RequestItem[]>;
  readonly collaborators: Signal<readonly CollaboratorOption[]>;
  readonly canConfigurePortal: Signal<boolean>;

  readonly statusOptions: readonly SelectOption[] = [
    { value: 'all', label: 'Estado: Todos' },
    { value: 'RECEIVED', label: 'Recibidas' },
    { value: 'IN_REVIEW', label: 'En revisión' },
    { value: 'ASSIGNED', label: 'Asignadas' },
    { value: 'IN_PROGRESS', label: 'En progreso' },
    { value: 'WAITING_REQUESTER', label: 'Esperando reportante' },
    { value: 'RESOLVED', label: 'Resueltas' },
    { value: 'CLOSED', label: 'Cerradas' },
    { value: 'REJECTED', label: 'Rechazadas' },
  ];

  readonly categoryOptions: readonly SelectOption[] = [
    { value: 'all', label: 'Categoría: Todas' },
    { value: 'maintenance', label: 'Mantenimiento' },
    { value: 'cleaning', label: 'Aseo y servicios' },
    { value: 'security', label: 'Seguridad' },
    { value: 'admin', label: 'Administrativa' },
    { value: 'complaint', label: 'Queja o reclamo' },
    { value: 'other', label: 'Otro' },
  ];

  readonly projectOptions = computed<readonly SelectOption[]>(() => [
    { value: 'all', label: 'Proyecto: Todos' },
    ...this.requestsService.portalConfigs().map((c) => ({
      value: c.projectId,
      label: c.projectName,
    })),
  ]);

  readonly currentProjectPortalRoute = computed<string>(() => {
    const selected = this.projectFilter();
    const projectId = selected !== 'all' ? selected : this.selectedConfigProject();
    const configs = this.requestsService.portalConfigs();
    const cfg = configs.find((c) => c.projectId === projectId) ?? configs.find((c) => c.isEnabled) ?? configs[0];
    return cfg ? `/solicitudes/${cfg.slug}` : '/app/novedades';
  });

  readonly assigneeOptions = computed<readonly SelectOption[]>(() => [
    { value: 'all', label: 'Responsable: Todos' },
    ...this.collaborators().map((c) => ({ value: c.id, label: c.name })),
  ]);

  readonly hasActiveFilters = computed(
    () =>
      this.searchTerm().trim().length > 0 ||
      this.projectFilter() !== 'all' ||
      this.statusFilter() !== 'all' ||
      this.categoryFilter() !== 'all' ||
      this.assigneeFilter() !== 'all'
  );

  readonly filteredRequests = computed(() => this.requestsService.getRequests(this.filters(this.statusFilter())));

  // --- Móvil: chips de estado y hoja de filtros ------------------------------
  readonly filtersOpen = signal(false);

  /**
   * Un chip por estado con su conteo (con los demás filtros aplicados). Solo se
   * muestran los estados que tienen novedades, «Todas» y el elegido, para no
   * llenar la fila de chips en cero.
   */
  readonly statusChips = computed(() => {
    const base = this.requestsService.getRequests(this.filters('all'));
    const selected = this.statusFilter();
    return this.statusOptions
      .map((option) => ({
        value: option.value as RequestStatus | 'all',
        label: option.value === 'all' ? 'Todas' : option.label,
        count: option.value === 'all' ? base.length : base.filter((r) => r.status === option.value).length,
      }))
      .filter((chip) => chip.value === 'all' || chip.value === selected || chip.count > 0);
  });

  readonly activeChips = computed<readonly { key: SheetFilterKey; label: string }[]>(() => {
    const label = (options: readonly SelectOption[], value: string) =>
      (options.find((o) => o.value === value)?.label ?? value).replace(/^[^:]+:\s*/, '');
    const chips: { key: SheetFilterKey; label: string }[] = [];
    if (this.projectFilter() !== 'all') {
      chips.push({ key: 'project', label: label(this.projectOptions(), this.projectFilter()) });
    }
    if (this.categoryFilter() !== 'all') {
      chips.push({ key: 'category', label: label(this.categoryOptions, this.categoryFilter()) });
    }
    if (this.assigneeFilter() !== 'all') {
      chips.push({ key: 'assignee', label: label(this.assigneeOptions(), this.assigneeFilter()) });
    }
    return chips;
  });

  readonly activeFilterCount = computed(() => this.activeChips().length);

  private filters(status: RequestStatus | 'all'): RequestFilters {
    return {
      search: this.searchTerm(),
      projectId: this.projectFilter(),
      status,
      category: this.categoryFilter(),
      assignedEmployeeId: this.assigneeFilter(),
    };
  }

  constructor() {
    // Con la hoja de filtros abierta la página de fondo no se desplaza.
    const body = inject(DOCUMENT).body;
    effect(() => {
      body.style.overflow = this.filtersOpen() ? 'hidden' : '';
    });
    inject(DestroyRef).onDestroy(() => (body.style.overflow = ''));

    this.kpis = this.requestsService.kpis;
    this.allRequests = this.requestsService.requests;
    this.collaborators = this.requestsService.collaborators;
    this.canConfigurePortal = computed(() => this.requestsService.can('configure-portal'));
    this.requestsService.load();
    this.requestsService.loadPortals();
    this.requestsService.loadCollaborators();
    this.requestsService
      .changes()
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.requestsService.load());
  }

  onSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.searchTerm.set(target.value);
  }

  setStatusFilter(value: string): void {
    this.statusFilter.set(value as RequestStatus | 'all');
  }

  setCategoryFilter(value: string): void {
    this.categoryFilter.set(value as RequestCategory | 'all');
  }

  removeChip(key: SheetFilterKey): void {
    if (key === 'project') this.projectFilter.set('all');
    else if (key === 'category') this.categoryFilter.set('all');
    else this.assigneeFilter.set('all');
  }

  openFilters(): void {
    this.filtersOpen.set(true);
  }

  closeFilters(): void {
    this.filtersOpen.set(false);
  }

  /** Limpia los filtros de la hoja; conserva la búsqueda y el estado. */
  clearSheetFilters(): void {
    this.projectFilter.set('all');
    this.categoryFilter.set('all');
    this.assigneeFilter.set('all');
  }

  resetFilters(): void {
    this.searchTerm.set('');
    this.projectFilter.set('all');
    this.statusFilter.set('all');
    this.categoryFilter.set('all');
    this.assigneeFilter.set('all');
  }

  openPortalDrawer(projectId?: string): void {
    if (projectId) {
      this.selectedConfigProject.set(projectId);
    } else if (this.projectFilter() !== 'all') {
      this.selectedConfigProject.set(this.projectFilter());
    } else {
      this.selectedConfigProject.set(this.requestsService.portalConfigs()[0]?.projectId ?? '');
    }
    this.isPortalDrawerOpen.set(true);
  }

  closePortalDrawer(): void {
    this.isPortalDrawerOpen.set(false);
  }

  getStatusMeta(status: RequestStatus) {
    return REQUEST_STATUS_MAP[status];
  }

  getCategoryLabel(category: RequestCategory): string {
    return REQUEST_CATEGORY_LABELS[category] || category;
  }

  getPriorityMeta(priority: RequestPriority) {
    return REQUEST_PRIORITY_LABELS[priority];
  }

  getInitials(name: string): string {
    if (!name) return 'IN';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  }

  formatDate(isoString: string): string {
    try {
      const date = new Date(isoString);
      return this.dates.dateTime(date);
    } catch {
      return isoString;
    }
  }

  navigateToDetail(requestId: string): void {
    this.router.navigate(['/app/novedades', requestId]);
  }
}
