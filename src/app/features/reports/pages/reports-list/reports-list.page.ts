import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { DateFormatService } from '@core/preferences/date-format.service';
import { SgDatePipe } from '@shared/pipes/sg-date.pipe';
import { CommonModule } from '@angular/common';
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

@Component({
  selector: 'sg-reports-list-page',
  standalone: true,
  imports: [SgDatePipe, ButtonComponent, 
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

  constructor() {
    this.reportsService.load();
    this.reportsService.loadProjects();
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
