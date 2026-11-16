import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';

import { IconComponent } from '@shared/components/icon/icon.component';
import { BadgeComponent } from '@shared/components/badge/badge.component';
import {
  PublicRequestsService,
  type PublicTrackingResult,
} from '../../services/public-requests.service';
import type { RequestStatus } from '../../models/request.model';
import { REQUEST_STATUS_MAP } from '../../models/request.model';

@Component({
  selector: 'sg-public-tracking-page',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent, BadgeComponent],
  templateUrl: './public-tracking.page.html',
  styleUrl: './public-tracking.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicTrackingPage {
  private readonly publicRequestsService = inject(PublicRequestsService);
  private readonly router = inject(Router);

  // Input de ruta (/solicitudes/seguimiento/:token)
  readonly token = input<string>('');

  readonly manualTokenInput = signal('');

  readonly trackingData = computed<PublicTrackingResult | null>(() => {
    const q = this.token() || this.manualTokenInput();
    if (!q) return null;
    return this.publicRequestsService.getTrackingData(q);
  });

  getStatusMeta(status: string) {
    const s = (status as RequestStatus) || 'RECEIVED';
    return REQUEST_STATUS_MAP[s] || REQUEST_STATUS_MAP.RECEIVED;
  }

  formatDate(isoString: string): string {
    try {
      const date = new Date(isoString);
      return new Intl.DateTimeFormat('es-CO', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(date);
    } catch {
      return isoString;
    }
  }

  formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  getInitials(name: string): string {
    if (!name) return 'OP';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  }

  consultManual(): void {
    const q = this.manualTokenInput().trim();
    if (q) {
      this.router.navigate(['/solicitudes/seguimiento', q]);
    }
  }
}
