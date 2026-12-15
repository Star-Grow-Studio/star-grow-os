import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IconComponent } from '@shared/components/icon/icon.component';
import { BadgeComponent } from '@shared/components/badge/badge.component';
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
  imports: [ButtonComponent, 
    CommonModule,
    FormsModule,
    IconComponent,
    BadgeComponent,
    SelectComponent,
    GenerateReportModalComponent,
    ReportPreviewModalComponent,
  ],
  templateUrl: './reports-list.page.html',
  styleUrl: './reports-list.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportsListPage {
  readonly reportsService: ReportsService;

  readonly isGenerateModalOpen = signal(false);
  readonly isPreviewModalOpen = signal(false);
  readonly reportToPreview = signal<ReportItem | null>(null);
  readonly reportPendingDelete = signal<ReportItem | null>(null);

  constructor(reportsService?: ReportsService) {
    if (reportsService) {
      this.reportsService = reportsService;
    } else {
      try {
        this.reportsService = inject(ReportsService);
      } catch {
        this.reportsService = new ReportsService();
      }
    }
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
    return this.reportsService.projectOptions;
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
