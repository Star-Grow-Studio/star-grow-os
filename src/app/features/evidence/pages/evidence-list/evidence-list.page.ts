import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { SgDatePipe } from '@shared/pipes/sg-date.pipe';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { IconComponent } from '@shared/components/icon/icon.component';
import { BadgeComponent } from '@shared/components/badge/badge.component';
import { SelectComponent } from '@shared/components/select/select.component';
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

@Component({
  selector: 'sg-evidence-list-page',
  standalone: true,
  imports: [SgDatePipe, ButtonComponent, 
    CommonModule,
    FormsModule,
    IconComponent,
    BadgeComponent,
    SelectComponent,
  ],
  templateUrl: './evidence-list.page.html',
  styleUrl: './evidence-list.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EvidenceListPage {
  private readonly evidenceService = inject(EvidenceService);
  private readonly router = inject(Router);
  private readonly permissionService = inject(PermissionService);

  // Paginación
  readonly pageSize = signal(6);
  readonly currentPage = signal(1);

  constructor() {
    this.evidenceService.load();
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
