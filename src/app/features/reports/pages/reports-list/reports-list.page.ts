import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { DateFormatService } from '@core/preferences/date-format.service';
import { SgDatePipe } from '@shared/pipes/sg-date.pipe';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';
import { CommonModule, DOCUMENT } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IconComponent } from '@shared/components/icon/icon.component';
import { SelectComponent } from '@shared/components/select/select.component';

import { ReportsService } from '../../services/reports.service';
import type {
  GenerateReportDto,
  ReportFormat,
  ReportItem,
  ReportType,
} from '../../models/report.model';
import { REPORT_TYPE_MAP } from '../../models/report.model';
import { GenerateReportModalComponent } from '../../components/generate-report-modal/generate-report-modal.component';
import { ReportPreviewModalComponent } from '../../components/report-preview-modal/report-preview-modal.component';
import { ButtonComponent } from '@shared/components/button/button.component';
import { SheetDragDirective } from '@shared/directives/sheet-drag.directive';

/** Chips de estado de la vista móvil (reemplazan las tarjetas de indicadores). */
const STATUS_CHIPS: readonly { readonly value: string; readonly label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'ready', label: 'Listos' },
  { value: 'generating', label: 'Generando' },
  { value: 'error', label: 'Con error' },
];

/** Filtros de la hoja móvil (el estado va en chips y la búsqueda arriba). */
type SheetFilterKey = 'projectId' | 'type';

@Component({
  selector: 'sg-reports-list-page',
  standalone: true,
  imports: [SkeletonComponent, SheetDragDirective, SgDatePipe, ButtonComponent, 
    CommonModule,
    FormsModule,
    IconComponent,
    SelectComponent,
    GenerateReportModalComponent,
    ReportPreviewModalComponent,
  ],
  templateUrl: './reports-list.page.html',
  styleUrl: './reports-list.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closeFilters()' },
})
export class ReportsListPage {
  private readonly dates = inject(DateFormatService);
  readonly reportsService = inject(ReportsService);

  /** Para el rótulo de la tarjeta «Mes actual». */
  protected readonly monthLabel = new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric' }).format(new Date());

  readonly isGenerateModalOpen = signal(false);
  readonly isPreviewModalOpen = signal(false);
  readonly reportToPreview = signal<ReportItem | null>(null);
  readonly reportPendingDelete = signal<ReportItem | null>(null);

  // --- Móvil: chips de estado y hoja de filtros ------------------------------
  readonly filtersOpen = signal(false);

  /** Solo los estados con informes, «Todos» y el elegido (sin chips en cero). */
  readonly statusChips = computed(() => {
    const counts = this.reportsService.statusCounts();
    const selected = this.reportsService.filters().status;
    return STATUS_CHIPS.map((chip) => ({ ...chip, count: counts[chip.value] ?? 0 })).filter(
      (chip) => chip.value === 'all' || chip.value === selected || chip.count > 0,
    );
  });

  readonly activeChips = computed<readonly { key: SheetFilterKey; label: string }[]>(() => {
    const f = this.reportsService.filters();
    const label = (options: readonly { value: string; label: string }[], value: string) =>
      options.find((o) => o.value === value)?.label ?? value;
    const chips: { key: SheetFilterKey; label: string }[] = [];
    if (f.projectId !== 'all') {
      chips.push({ key: 'projectId', label: label(this.reportsService.projectOptions(), f.projectId) });
    }
    if (f.type !== 'all') {
      chips.push({ key: 'type', label: label(this.reportsService.typeOptions, f.type) });
    }
    return chips;
  });

  readonly activeFilterCount = computed(() => this.activeChips().length);

  constructor() {
    // Con la hoja de filtros abierta la página de fondo no se desplaza.
    const body = inject(DOCUMENT).body;
    effect(() => {
      body.style.overflow = this.filtersOpen() ? 'hidden' : '';
    });
    inject(DestroyRef).onDestroy(() => (body.style.overflow = ''));

    this.reportsService.load();
    this.reportsService.loadProjects();
  }

  openFilters(): void {
    this.filtersOpen.set(true);
  }

  closeFilters(): void {
    this.filtersOpen.set(false);
  }

  /** Limpia los filtros de la hoja; conserva la búsqueda y el estado. */
  clearSheetFilters(): void {
    this.reportsService.setFilter('projectId', 'all');
    this.reportsService.setFilter('type', 'all');
  }

  get reports() {
    return this.reportsService.reports();
  }

  get filteredReports() {
    return this.reportsService.filteredReports();
  }

  get kpis() {
    return this.reportsService.kpis();
  }

  get filters() {
    return this.reportsService.filters();
  }

  get projectOptions() {
    return this.reportsService.projectOptions();
  }

  get typeOptions() {
    return this.reportsService.typeOptions;
  }

  get statusOptions() {
    return this.reportsService.statusOptions;
  }

  get hasActiveFilters() {
    return this.reportsService.hasActiveFilters();
  }

  periodLabel({ periodStart, periodEnd }: ReportItem): string {
    return `${this.dates.date(periodStart)} – ${this.dates.date(periodEnd)}`;
  }

  getTypeMeta(type: ReportType) {
    return REPORT_TYPE_MAP[type];
  }

  onSearchInput(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.reportsService.setFilter('search', val);
  }

  clearSearch(): void {
    this.reportsService.setFilter('search', '');
  }

  onFilterChange(key: 'projectId' | 'type' | 'status', value: string): void {
    this.reportsService.setFilter(key, value);
  }

  resetFilters(): void {
    this.reportsService.resetFilters();
  }

  // Modales
  openGenerateModal(): void {
    this.isGenerateModalOpen.set(true);
  }

  closeGenerateModal(): void {
    this.isGenerateModalOpen.set(false);
  }

  handleGenerateReport(dto: GenerateReportDto): void {
    this.reportsService.generateReport(dto);
    this.closeGenerateModal();
  }

  openPreview(report: ReportItem): void {
    this.reportToPreview.set(report);
    this.isPreviewModalOpen.set(true);
  }

  closePreview(): void {
    this.isPreviewModalOpen.set(false);
    this.reportToPreview.set(null);
  }

  downloadReport(id: string, format: ReportFormat): void {
    this.reportsService.downloadReport(id, format);
  }

  requestDelete(report: ReportItem): void {
    this.reportPendingDelete.set(report);
  }

  confirmDelete(): void {
    const target = this.reportPendingDelete();
    if (target) {
      this.reportsService.deleteReport(target.id);
      this.reportPendingDelete.set(null);
    }
  }

  cancelDelete(): void {
    this.reportPendingDelete.set(null);
  }
}
