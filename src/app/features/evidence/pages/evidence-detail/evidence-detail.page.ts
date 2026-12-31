import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { SgDatePipe } from '@shared/pipes/sg-date.pipe';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { IconComponent } from '@shared/components/icon/icon.component';
import { BadgeComponent } from '@shared/components/badge/badge.component';
import { PermissionService } from '@core/permissions/services/permission.service';
import { EvidenceService } from '../../services/evidence.service';
import type {
  EvidenceItem,
  EvidenceStatus,
  RequestCorrectionsDto,
} from '../../models/evidence.model';
import { EVIDENCE_STATUS_MAP } from '../../models/evidence.model';
import { RequestCorrectionsModalComponent } from '../../components/request-corrections-modal/request-corrections-modal.component';
import { ButtonComponent } from '@shared/components/button/button.component';

@Component({
  selector: 'sg-evidence-detail-page',
  standalone: true,
  imports: [SkeletonComponent, SgDatePipe, ButtonComponent, 
    CommonModule,
    FormsModule,
    RouterLink,
    IconComponent,
    BadgeComponent,
    RequestCorrectionsModalComponent,
  ],
  templateUrl: './evidence-detail.page.html',
  styleUrl: './evidence-detail.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EvidenceDetailPage {
  private readonly evidenceService = inject(EvidenceService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly permissions = inject(PermissionService);

  protected readonly loading = this.evidenceService.loading;
  protected readonly canReview = computed(() => this.permissions.allows(this.evidence(), 'evidence:review'));

  // Modales y control de visor
  readonly isCorrectionsOpen = signal(false);
  readonly zoomLevel = signal(100);
  readonly newCommentText = signal('');
  readonly currentPhotoIndex = signal(0);
  private touchStartX = 0;
  private touchEndX = 0;

  // Evidencia activa reactiva
  readonly evidence = computed<EvidenceItem | null>(() => {
    // 1. Del snapshot de ruta (/app/evidence/:id)
    const routeId = this.route.snapshot?.paramMap.get('id');
    if (routeId) {
      const item = this.evidenceService.getEvidenceById(routeId);
      if (item) return item;
    }

    // 2. De la selección previa del servicio
    return this.evidenceService.selectedEvidence();
  });

  // Lista normalizada de fotos para soporte de carrusel multi-foto
  readonly photos = computed<readonly string[]>(() => {
    const ev = this.evidence();
    if (!ev) return [];
    if (ev.photos && ev.photos.length > 0) return ev.photos;
    return [ev.imageUrl];
  });

  readonly currentPhoto = computed<string>(() => {
    const list = this.photos();
    const idx = this.currentPhotoIndex();
    return list[idx] ?? list[0] ?? '';
  });

  nextPhoto(): void {
    const total = this.photos().length;
    if (total <= 1) return;
    this.currentPhotoIndex.update((idx) => (idx + 1) % total);
  }

  prevPhoto(): void {
    const total = this.photos().length;
    if (total <= 1) return;
    this.currentPhotoIndex.update((idx) => (idx - 1 + total) % total);
  }

  setPhoto(index: number): void {
    if (index >= 0 && index < this.photos().length) {
      this.currentPhotoIndex.set(index);
    }
  }

  onTouchStart(e: TouchEvent): void {
    this.touchStartX = e.changedTouches[0].clientX;
  }

  onTouchEnd(e: TouchEvent): void {
    this.touchEndX = e.changedTouches[0].clientX;
    const delta = this.touchEndX - this.touchStartX;
    if (Math.abs(delta) > 40) {
      if (delta < 0) {
        this.nextPhoto();
      } else {
        this.prevPhoto();
      }
    }
  }

  constructor() {
    this.evidenceService.load();
  }

  getStatusMeta(status: EvidenceStatus) {
    return EVIDENCE_STATUS_MAP[status];
  }

  zoomIn(): void {
    this.zoomLevel.update((z) => Math.min(250, z + 25));
  }

  zoomOut(): void {
    this.zoomLevel.update((z) => Math.max(50, z - 25));
  }

  resetZoom(): void {
    this.zoomLevel.set(100);
  }

  handleApprove(): void {
    const ev = this.evidence();
    if (!ev) return;
    this.evidenceService.approveEvidence({ evidenceId: ev.id });
  }

  openCorrectionsModal(): void {
    this.isCorrectionsOpen.set(true);
  }

  closeCorrectionsModal(): void {
    this.isCorrectionsOpen.set(false);
  }

  handleSubmitCorrections(dto: RequestCorrectionsDto): void {
    this.evidenceService.requestCorrections(dto);
    this.closeCorrectionsModal();
  }

  handleAddComment(): void {
    const text = this.newCommentText().trim();
    const ev = this.evidence();
    if (!text || !ev) return;

    this.evidenceService.addComment(ev.id, text);
    this.newCommentText.set('');
  }

  goBack(): void {
    this.router.navigate(['/app/evidence']);
  }
}
