import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { DateFormatService } from '@core/preferences/date-format.service';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, finalize, merge, of, startWith, switchMap } from 'rxjs';

import { IconComponent } from '@shared/components/icon/icon.component';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';
import { BadgeComponent } from '@shared/components/badge/badge.component';
import type { AppError } from '@shared/models/app-error.model';
import { PublicBrandService } from '../../services/public-brand.service';
import { PublicRequestsService } from '../../services/public-requests.service';
import type { RequestProgress, RequestStatus } from '../../models/request.model';
import { PHOTO_RULES, REQUEST_STATUS_MAP, arePhotosValid } from '../../models/request.model';
import { ButtonComponent } from '@shared/components/button/button.component';
import { PhotoStripComponent } from '@shared/components/photo-strip/photo-strip.component';

/** Qué pasa con el trabajo, en palabras del solicitante. */
const PROGRESS_LABELS: Record<RequestProgress['status'], string> = {
  pending: 'Trabajo programado, aún sin iniciar',
  in_progress: 'Trabajo en curso',
  stand_by: 'Trabajo en pausa',
  completed: 'Trabajo terminado',
};

@Component({
  selector: 'sg-public-tracking-page',
  standalone: true,
  imports: [SkeletonComponent, PhotoStripComponent, ButtonComponent, CommonModule, FormsModule, IconComponent, BadgeComponent],
  templateUrl: './public-tracking.page.html',
  styleUrl: './public-tracking.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicTrackingPage {
  private readonly dates = inject(DateFormatService);
  private readonly publicRequestsService = inject(PublicRequestsService);
  private readonly router = inject(Router);
  protected readonly brand = inject(PublicBrandService);

  /** Tras enviar una observación se recarga sin esperar al aviso en vivo. */
  private readonly refresh = new Subject<void>();

  // Input de ruta (/solicitudes/seguimiento/:token)
  readonly token = input<string>('');

  readonly manualTokenInput = signal('');

  /** `undefined` mientras carga; `null` si no se encontró. Se actualiza en vivo. */
  readonly trackingData = toSignal(
    toObservable(this.token).pipe(
      switchMap((query) => (query ? this.follow(query).pipe(startWith(undefined)) : of(null))),
    ),
  );

  /** Línea de tiempo con las respuestas dentro de la observación que contestan. */
  protected readonly timeline = computed(() => {
    const activities = this.trackingData()?.publicActivities ?? [];
    return activities
      .filter((a) => !a.replyTo)
      .map((activity) => ({
        activity,
        // Llegan de la más reciente a la más antigua; una conversación se lee al revés.
        replies: activities.filter((a) => a.replyTo === activity.id).reverse(),
      }));
  });

  // Observación del solicitante
  protected readonly photoTypes = PHOTO_RULES.types.join(',');
  readonly observation = signal('');
  readonly photos = signal<readonly { readonly file: File; readonly url: string }[]>([]);
  readonly sending = signal(false);
  readonly sendError = signal('');
  readonly sent = signal(false);
  readonly canSend = computed(
    () => !this.sending() && (this.observation().trim().length > 0 || this.photos().length > 0),
  );

  constructor() {
    effect(() => this.brand.apply(this.trackingData()?.tenantSlug));
    inject(DestroyRef).onDestroy(() => this.clearPhotos());
  }

  progressLabel(progress: RequestProgress): string {
    return PROGRESS_LABELS[progress.status];
  }

  onPhotosSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const incoming = Array.from(input.files ?? []);
    input.value = '';
    if (!incoming.length) return;
    if (!arePhotosValid([...this.photos().map((p) => p.file), ...incoming])) {
      this.sendError.set(PHOTO_RULES.message);
      return;
    }
    this.sendError.set('');
    this.photos.update((list) => [
      ...list,
      ...incoming.map((file) => ({ file, url: URL.createObjectURL(file) })),
    ]);
  }

  removePhoto(url: string): void {
    URL.revokeObjectURL(url);
    this.photos.update((list) => list.filter((p) => p.url !== url));
  }

  sendObservation(): void {
    if (!this.canSend()) return;
    this.sending.set(true);
    this.sendError.set('');
    this.sent.set(false);
    this.publicRequestsService
      .sendObservation(this.token(), this.observation().trim(), this.photos().map((p) => p.file))
      .pipe(finalize(() => this.sending.set(false)))
      .subscribe({
        next: () => {
          this.observation.set('');
          this.clearPhotos();
          this.sent.set(true);
          this.refresh.next();
        },
        // Se conserva lo escrito para poder reintentar.
        error: (error: AppError) => this.sendError.set(error.userMessage),
      });
  }

  private clearPhotos(): void {
    for (const { url } of this.photos()) URL.revokeObjectURL(url);
    this.photos.set([]);
  }

  private follow(query: string) {
    const fetch = () => this.publicRequestsService.getTrackingData(query);
    return fetch().pipe(
      catchError(() => of(null)),
      switchMap((first) =>
        first
          ? merge(this.publicRequestsService.changes(query), this.refresh).pipe(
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
      return this.dates.dateTime(date);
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
