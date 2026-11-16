import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { IconComponent } from '@shared/components/icon/icon.component';
import { BadgeComponent } from '@shared/components/badge/badge.component';
import { SelectComponent } from '@shared/components/select/select.component';
import { PermissionService } from '@core/permissions/services/permission.service';
import { UserRole } from '@core/permissions/models/role.model';

import { EvidenceService } from '../../services/evidence.service';
import type {
  CreateEvidenceDto,
  EvidenceFilters,
  EvidenceItem,
  EvidenceStatus,
  EvidenceViewMode,
} from '../../models/evidence.model';
import { EVIDENCE_STATUS_MAP } from '../../models/evidence.model';
import { TakeEvidenceModalComponent } from '../../components/take-evidence-modal/take-evidence-modal.component';

@Component({
  selector: 'sg-evidence-list-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IconComponent,
    BadgeComponent,
    SelectComponent,
    TakeEvidenceModalComponent,
  ],
  templateUrl: './evidence-list.page.html',
  styleUrl: './evidence-list.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EvidenceListPage {
  private readonly evidenceService: EvidenceService;
  private readonly router?: Router;
  private readonly permissionService?: PermissionService;

  // Modales
  readonly isTakeModalOpen = signal(false);

  // Paginación
  readonly pageSize = signal(6);
  readonly currentPage = signal(1);

  constructor(
    evidenceService?: EvidenceService,
    router?: Router,
    permissionService?: PermissionService,
  ) {
    if (evidenceService) {
      this.evidenceService = evidenceService;
    } else {
      try {
        this.evidenceService = inject(EvidenceService);
      } catch {
        this.evidenceService = new EvidenceService();
      }
    }

    if (router) {
      this.router = router;
    } else {
      try {
        this.router = inject(Router);
      } catch {
        this.router = undefined;
      }
    }

    if (permissionService) {
      this.permissionService = permissionService;
    } else {
      try {
        this.permissionService = inject(PermissionService);
      } catch {
        this.permissionService = undefined;
      }
    }
  }

  readonly isEmployee = computed(() => {
    return this.permissionService?.primaryRole() === UserRole.EMPLOYEE;
  });

  readonly canFilterByCollaborator = computed(() => !this.isEmployee());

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
    return `Mostrando ${start}–${end} de ${total} fotografías`;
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
    this.router?.navigate(['/app/evidence', item.id]);
  }

  openTakeModal(): void {
    this.isTakeModalOpen.set(true);
  }

  closeTakeModal(): void {
    this.isTakeModalOpen.set(false);
  }

  handleCreateEvidence(dto: CreateEvidenceDto): void {
    const created = this.evidenceService.createEvidence(dto);
    this.closeTakeModal();
    if (created) {
      this.openPreview(created);
    }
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
