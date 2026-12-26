import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { SgDatePipe } from '@shared/pipes/sg-date.pipe';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';
import { CommonModule, DOCUMENT } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { IconComponent } from '@shared/components/icon/icon.component';
import { BadgeComponent } from '@shared/components/badge/badge.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import { PermissionService } from '@core/permissions/services/permission.service';

import { EvidenceService } from '../../services/evidence.service';
import type {
  EvidenceFilters,
  EvidenceItem,
  EvidenceStatus,
  EvidenceViewMode,
} from '../../models/evidence.model';
import { EVIDENCE_STATUS_MAP } from '../../models/evidence.model';
import { ButtonComponent } from '@shared/components/button/button.component';
import { SheetDragDirective } from '@shared/directives/sheet-drag.directive';

/** Filtros que viven en la hoja de móvil (el estado va en chips y la búsqueda arriba). */
type SheetFilterKey = 'projectId' | 'assignmentId' | 'collaboratorId' | 'dateRange';

interface ActiveChip {
  readonly key: SheetFilterKey;
  readonly label: string;
}

const STATUS_CHIPS: readonly { readonly value: 'all' | EvidenceStatus; readonly label: string }[] = [
  { value: 'all', label: 'Todas' },
  { value: 'pending', label: 'Pendientes' },
  { value: 'approved', label: 'Aprobadas' },
  { value: 'rejected', label: 'Con observaciones' },
];

@Component({
  selector: 'sg-evidence-list-page',
  standalone: true,
  imports: [SkeletonComponent, SheetDragDirective, SgDatePipe, ButtonComponent, 
    CommonModule,
    FormsModule,
    IconComponent,
    BadgeComponent,
    SelectComponent,
  ],
  templateUrl: './evidence-list.page.html',
  styleUrl: './evidence-list.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closeFilters()' },
})
export class EvidenceListPage {
  private readonly evidenceService = inject(EvidenceService);
  /** Al recargar se conserva lo que ya se ve. */
  protected readonly loading = computed(
    () => this.evidenceService.loading() && this.evidenceService.evidences().length === 0,
  );
  private readonly router = inject(Router);
  private readonly permissionService = inject(PermissionService);
  private readonly document = inject(DOCUMENT);

  // Paginación
  readonly pageSize = signal(6);
  readonly currentPage = signal(1);

  /** Hoja de filtros en móvil (en escritorio los filtros van en línea). */
  readonly filtersOpen = signal(false);

  constructor() {
    this.evidenceService.load();
    // Con la hoja abierta la página de fondo no se desplaza.
    effect(() => {
      this.document.body.style.overflow = this.filtersOpen() ? 'hidden' : '';
    });
    inject(DestroyRef).onDestroy(() => (this.document.body.style.overflow = ''));
  }

  /** Chips de estado con lo que mostraría cada uno con el resto de filtros aplicados. */
  readonly statusChips = computed(() => {
    const counts = this.evidenceService.statusCounts();
    return STATUS_CHIPS.map((chip) => ({ ...chip, count: counts[chip.value] }));
  });

  /** Filtros de la hoja que no están en «todos», como chips que se pueden quitar. */
  readonly activeChips = computed<readonly ActiveChip[]>(() => {
    const filters = this.evidenceService.activeFilters();
    const sources: readonly [SheetFilterKey, readonly SelectOption[]][] = [
      ['projectId', this.evidenceService.projectOptions()],
      ['assignmentId', this.evidenceService.assignmentOptions()],
      ['collaboratorId', this.evidenceService.collaboratorOptions()],
      ['dateRange', this.evidenceService.dateRangeOptions],
    ];
    return sources
      .filter(([key]) => filters[key] !== 'all')
      .map(([key, options]) => {
        const label = options.find((option) => option.value === filters[key])?.label ?? filters[key];
        // «Fecha: Hoy» → «Hoy»: el chip ya se entiende sin el prefijo.
        return { key, label: label.replace(/^[^:]+:\s*/, '') };
      });
  });

  readonly activeFilterCount = computed(() => this.activeChips().length);

  openFilters(): void {
    this.filtersOpen.set(true);
  }

  closeFilters(): void {
    this.filtersOpen.set(false);
  }

  /** Limpia los filtros de la hoja; la búsqueda y el estado se conservan. */
  clearSheetFilters(): void {
    for (const chip of this.activeChips()) {
      this.evidenceService.setFilter(chip.key, 'all');
    }
    this.currentPage.set(1);
  }

  /** Sin ver las labores de todos solo hay evidencias propias: no hay a quién filtrar. */
  readonly canFilterByCollaborator = computed(() =>
    this.permissionService.hasBackendPermission('assignments:read-all'),
  );

  getItemPhotos(item: EvidenceItem): readonly string[] {
    if (item.photos && item.photos.length > 0) {
      return item.photos;
    }
    return [item.thumbnailUrl];
  }

  // Getters para señales del servicio
  get activeFilters() {
    return this.evidenceService.activeFilters();
  }

  get viewMode() {
    return this.evidenceService.viewMode();
  }

  get projectOptions() {
    return this.evidenceService.projectOptions();
  }

  get assignmentOptions() {
    return this.evidenceService.assignmentOptions();
  }

  get collaboratorOptions() {
    return this.evidenceService.collaboratorOptions();
  }

  get statusOptions() {
    return this.evidenceService.statusOptions;
  }

  get dateRangeOptions() {
    return this.evidenceService.dateRangeOptions;
  }

  get hasActiveFilters() {
    return this.evidenceService.hasActiveFilters();
  }

  get kpis() {
    return this.evidenceService.kpis();
  }

  get selectedEvidence() {
    return this.evidenceService.selectedEvidence();
  }

  readonly filteredEvidences = computed(() => {
    return this.evidenceService.filteredEvidences();
  });

  readonly totalItems = computed(() => this.filteredEvidences().length);

  readonly totalPages = computed(() => {
    const total = this.totalItems();
    return Math.max(1, Math.ceil(total / this.pageSize()));
  });

  readonly paginatedEvidences = computed(() => {
    const list = this.filteredEvidences();
    const page = this.currentPage();
    const size = this.pageSize();
    const start = (page - 1) * size;
    return list.slice(start, start + size);
  });

  readonly paginationLabel = computed(() => {
    const total = this.totalItems();
    if (total === 0) return 'Sin resultados';
    const start = (this.currentPage() - 1) * this.pageSize() + 1;
    const end = Math.min(this.currentPage() * this.pageSize(), total);
    return `Mostrando ${start}–${end} de ${total} evidencias`;
  });

  getStatusMeta(status: EvidenceStatus) {
    return EVIDENCE_STATUS_MAP[status];
  }

  onSearchChange(term: string): void {
    this.evidenceService.setSearch(term);
    this.currentPage.set(1);
  }

  onFilterChange(key: keyof EvidenceFilters, val: string): void {
    this.evidenceService.setFilter(key, val);
    this.currentPage.set(1);
  }

  resetFilters(): void {
    this.evidenceService.resetFilters();
    this.currentPage.set(1);
  }

  setViewMode(mode: EvidenceViewMode): void {
    this.evidenceService.setViewMode(mode);
  }

  openPreview(item: EvidenceItem): void {
    this.evidenceService.selectEvidence(item.id);
    this.router.navigate(['/app/evidence', item.id]);
  }

  prevPage(): void {
    this.currentPage.update((p) => Math.max(1, p - 1));
  }

  nextPage(): void {
    this.currentPage.update((p) => Math.min(this.totalPages(), p + 1));
  }

  goToPage(page: number): void {
    this.currentPage.set(page);
  }
}
