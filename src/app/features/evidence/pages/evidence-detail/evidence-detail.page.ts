import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { IconComponent } from '@shared/components/icon/icon.component';
import { BadgeComponent } from '@shared/components/badge/badge.component';
import { EvidenceService } from '../../services/evidence.service';
import type {
  EvidenceItem,
  EvidenceStatus,
  RequestCorrectionsDto,
} from '../../models/evidence.model';
import { EVIDENCE_STATUS_MAP } from '../../models/evidence.model';
import { RequestCorrectionsModalComponent } from '../../components/request-corrections-modal/request-corrections-modal.component';

@Component({
  selector: 'sg-evidence-detail-page',
  standalone: true,
  imports: [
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
  private readonly evidenceService: EvidenceService;
  private readonly router: Router;
  private readonly route?: ActivatedRoute;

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
    const routeId = this.route?.snapshot?.paramMap?.get('id');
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

  constructor(
    evidenceService?: EvidenceService,
    router?: Router,
    route?: ActivatedRoute,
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
        this.router = {} as Router;
      }
    }

    if (route) {
      this.route = route;
    } else {
      try {
        this.route = inject(ActivatedRoute);
      } catch {
        this.route = undefined;
      }
    }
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

    this.evidenceService.addComment(
      ev.id,
      'Supervisión Técnica',
      'ST',
      text,
    );
    this.newCommentText.set('');
  }

  goBack(): void {
    this.router.navigate(['/app/evidence']);
  }
}
