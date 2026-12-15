import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { EMPTY, catchError, of, startWith, switchMap } from 'rxjs';

import { IconComponent } from '@shared/components/icon/icon.component';
import { BadgeComponent } from '@shared/components/badge/badge.component';
import { PublicRequestsService } from '../../services/public-requests.service';
import type { RequestStatus } from '../../models/request.model';
import { REQUEST_STATUS_MAP } from '../../models/request.model';
import { ButtonComponent } from '@shared/components/button/button.component';
import { PhotoStripComponent } from '@shared/components/photo-strip/photo-strip.component';

@Component({
  selector: 'sg-public-tracking-page',
  standalone: true,
  imports: [PhotoStripComponent, ButtonComponent, CommonModule, FormsModule, IconComponent, BadgeComponent],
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

  /** `undefined` mientras carga; `null` si no se encontró. Se actualiza en vivo. */
  readonly trackingData = toSignal(
    toObservable(this.token).pipe(
      switchMap((query) => (query ? this.follow(query).pipe(startWith(undefined)) : of(null))),
    ),
  );

  private follow(query: string) {
    const fetch = () => this.publicRequestsService.getTrackingData(query);
    return fetch().pipe(
      catchError(() => of(null)),
      switchMap((first) =>
        first
          ? this.publicRequestsService.changes(query).pipe(
              // Un fallo al refrescar conserva lo que ya se ve.
              switchMap(() => fetch().pipe(catchError(() => EMPTY))),
              startWith(first),
            )
          : of(null),
      ),
    );
  }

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
