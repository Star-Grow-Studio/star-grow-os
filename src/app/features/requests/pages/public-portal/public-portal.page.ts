import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DateFormatService } from '@core/preferences/date-format.service';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import type { AppError } from '@shared/models/app-error.model';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';

import { IconComponent } from '@shared/components/icon/icon.component';
import { BadgeComponent } from '@shared/components/badge/badge.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import { PublicBrandService } from '../../services/public-brand.service';
import { PublicRequestsService } from '../../services/public-requests.service';
import type {
  ContactLookupType,
  ProjectPortalConfig,
  PublicRequestSummary,
  RequestCategory,
  RequestStatus,
  StatusMetadata,
} from '../../models/request.model';
import {
  PHOTO_RULES,
  REQUEST_CATEGORY_LABELS,
  REQUEST_STATUS_MAP,
  arePhotosValid,
} from '../../models/request.model';
import { ButtonComponent } from '@shared/components/button/button.component';

export type PortalTab = 'create' | 'my_requests' | 'direct_radicado';

@Component({
  selector: 'sg-public-portal-page',
  standalone: true,
  imports: [SkeletonComponent, ButtonComponent, CommonModule, FormsModule, RouterLink, IconComponent, BadgeComponent, SelectComponent],
  templateUrl: './public-portal.page.html',
  styleUrl: './public-portal.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicPortalPage {
  private readonly dates = inject(DateFormatService);
  private readonly publicRequestsService = inject(PublicRequestsService);
  private readonly router = inject(Router);
  protected readonly brand = inject(PublicBrandService);
  private readonly route = inject(ActivatedRoute);

  // Signal del slug de ruta (/solicitudes/:slug)
  readonly slug = signal(this.route.snapshot.paramMap.get('slug') ?? '');

  // Pestaña activa: 'create' | 'my_requests' | 'direct_radicado'
  readonly activeTab = signal<PortalTab>('create');

  // Modo de vista del formulario de radicación: 'form' | 'success'
  readonly formViewMode = signal<'form' | 'success'>('form');

  // Campos del formulario de radicación
  readonly requesterName = signal('');
  readonly requesterEmail = signal('');
  readonly requesterPhone = signal('');
  readonly spaceLocation = signal('');
  readonly category = signal<RequestCategory>('maintenance');
  readonly description = signal('');
  readonly selectedFiles = signal<
    Array<{ name: string; sizeBytes: number; mimeType: string; url: string; file: File }>
  >([]);

  // Estados de proceso y respuesta de radicación
  readonly isSubmitting = signal(false);
  readonly errorMessage = signal('');
  readonly generatedRadicado = signal('');
  readonly generatedToken = signal('');
  readonly isCopied = signal(false);

  // Consulta por contacto (Req 3.4 - Correo o Teléfono)
  readonly lookupContactType = signal<ContactLookupType>('email');
  readonly lookupContactValue = signal('');
  readonly lookupOtpCode = signal('');
  readonly lookupStep = signal<'input' | 'otp' | 'results'>('input');
  readonly isRequestingCode = signal(false);
  readonly isVerifyingCode = signal(false);
  readonly lookupError = signal('');
  readonly lookupFeedback = signal('');
  readonly lookupResults = signal<readonly PublicRequestSummary[]>([]);

  // Consulta directa por código de radicado o token
  readonly directQueryInput = signal('');
  readonly directQueryError = signal('');

  /** `undefined` mientras carga; `null` si no existe o no está publicado. */
  readonly config = signal<ProjectPortalConfig | null | undefined>(undefined);

  constructor() {
    this.publicRequestsService.getPortalConfig(this.slug()).subscribe({
      next: (config) => {
        this.config.set(config);
        this.brand.apply(config.tenantSlug);
        if (config.categories.length) this.category.set(config.categories[0].id);
      },
      error: () => this.config.set(null),
    });
  }

  readonly availableCategories = computed(() => {
    const cfg = this.config();
    if (!cfg) return [];
    return cfg.categories.filter((c) => c.isEnabled);
  });

  readonly categoryOptions = computed<readonly SelectOption[]>(() => {
    return this.availableCategories().map((cat) => ({
      value: cat.id,
      label: cat.label,
    }));
  });

  readonly publicTrackingUrl = computed(() => {
    const token = this.generatedToken();
    if (!token) return '';
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/solicitudes/seguimiento/${token}`;
  });

  setTab(tab: PortalTab): void {
    this.activeTab.set(tab);
    this.errorMessage.set('');
    this.lookupError.set('');
    this.directQueryError.set('');
  }

  setCategory(val: string): void {
    this.category.set(val as RequestCategory);
  }

  getStatusMeta(status: RequestStatus): StatusMetadata {
    return REQUEST_STATUS_MAP[status];
  }

  onFileSelected(event: Event): void {
    const target = event.target as HTMLInputElement;
    if (!target.files || target.files.length === 0) return;

    const incoming = Array.from(target.files);
    target.value = '';
    if (!arePhotosValid([...this.selectedFiles().map((f) => f.file), ...incoming])) {
      this.errorMessage.set(PHOTO_RULES.message);
      return;
    }

    this.errorMessage.set('');
    this.selectedFiles.update((current) => [
      ...current,
      ...incoming.map((f) => ({
        name: f.name,
        sizeBytes: f.size,
        mimeType: f.type,
        url: URL.createObjectURL(f),
        file: f,
      })),
    ]);
  }

  removeFile(index: number): void {
    this.selectedFiles.update((current) => current.filter((_, i) => i !== index));
  }

  onSubmit(): void {
    this.errorMessage.set('');

    const cfg = this.config();
    if (!cfg) {
      this.errorMessage.set('El proyecto solicitado no existe.');
      return;
    }

    if (cfg.isReceptionEnabled === false) {
      this.errorMessage.set('La recepción de nuevas solicitudes para este proyecto se encuentra en pausa.');
      return;
    }

    if (!this.requesterName().trim()) {
      this.errorMessage.set('Por favor ingresa tu nombre completo.');
      return;
    }

    if (!this.requesterEmail().trim() && !this.requesterPhone().trim()) {
      this.errorMessage.set('Debes proporcionar al menos un correo o teléfono para poder contactarte.');
      return;
    }

    if (this.requesterEmail().trim() && !this.isValidEmail(this.requesterEmail().trim())) {
      this.errorMessage.set('El formato del correo electrónico ingresado no es válido.');
      return;
    }

    if (!this.spaceLocation().trim()) {
      this.errorMessage.set('Por favor indica el local, oficina o espacio reportado.');
      return;
    }

    if (!this.description().trim()) {
      this.errorMessage.set('Por favor describe la novedad o requerimiento con el mayor detalle posible.');
      return;
    }

    const body = new FormData();
    const fields = {
      requesterName: this.requesterName().trim(),
      requesterEmail: this.requesterEmail().trim(),
      requesterPhone: this.requesterPhone().trim(),
      spaceLocation: this.spaceLocation().trim(),
      category: this.category(),
      description: this.description().trim(),
    };
    for (const [key, value] of Object.entries(fields)) {
      if (value) body.append(key, value);
    }
    for (const { file } of this.selectedFiles()) body.append('files', file);

    this.isSubmitting.set(true);
    this.publicRequestsService
      .submitRequest(this.slug(), body)
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: (result) => {
          this.generatedRadicado.set(result.radicado);
          this.generatedToken.set(result.trackingToken);
          this.formViewMode.set('success');
        },
        error: (error: AppError) => this.errorMessage.set(error.userMessage),
      });
  }

  // Métodos de consulta de solicitudes (Req 3.4)
  setLookupContactType(type: ContactLookupType): void {
    this.lookupContactType.set(type);
    this.lookupContactValue.set('');
    this.lookupOtpCode.set('');
    this.lookupError.set('');
    this.lookupFeedback.set('');
    this.lookupStep.set('input');
  }

  onRequestVerificationCode(): void {
    this.lookupError.set('');
    this.lookupFeedback.set('');

    const val = this.lookupContactValue().trim();
    if (!val) {
      this.lookupError.set(
        this.lookupContactType() === 'email'
          ? 'Por favor ingresa tu correo electrónico.'
          : 'Por favor ingresa tu número telefónico.'
      );
      return;
    }

    if (this.lookupContactType() === 'email' && !this.isValidEmail(val)) {
      this.lookupError.set('El correo electrónico no tiene un formato válido.');
      return;
    }

    if (this.lookupContactType() === 'phone') {
      this.lookupError.set(
        'La consulta por teléfono aún no está disponible. Usa tu correo o el número de radicado.',
      );
      return;
    }

    this.isRequestingCode.set(true);
    this.publicRequestsService
      .requestVerificationCode(this.slug(), val)
      .pipe(finalize(() => this.isRequestingCode.set(false)))
      .subscribe({
        next: ({ message }) => {
          this.lookupFeedback.set(message);
          this.lookupStep.set('otp');
        },
        error: (error: AppError) => this.lookupError.set(error.userMessage),
      });
  }

  onVerifyAndLookup(): void {
    this.lookupError.set('');
    const code = this.lookupOtpCode().trim();
    if (!code) {
      this.lookupError.set('Por favor ingresa el código de 6 dígitos.');
      return;
    }

    this.isVerifyingCode.set(true);
    this.publicRequestsService
      .verifyAndLookupRequests(this.slug(), this.lookupContactValue().trim(), code)
      .pipe(finalize(() => this.isVerifyingCode.set(false)))
      .subscribe({
        next: (requests) => {
          this.lookupResults.set(requests);
          this.lookupStep.set('results');
        },
        error: (error: AppError) => this.lookupError.set(error.userMessage),
      });
  }

  resetLookup(): void {
    this.lookupContactValue.set('');
    this.lookupOtpCode.set('');
    this.lookupError.set('');
    this.lookupFeedback.set('');
    this.lookupResults.set([]);
    this.lookupStep.set('input');
  }

  // Búsqueda directa por radicado
  consultDirectRadicado(): void {
    const query = this.directQueryInput().trim();
    if (!query) {
      this.directQueryError.set('Ingresa el número de radicado o token de seguimiento.');
      return;
    }

    this.router.navigate(['/solicitudes/seguimiento', query]);
  }

  copyTrackingLink(): void {
    const url = this.publicTrackingUrl();
    if (!url) return;

    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(url).then(() => {
        this.isCopied.set(true);
        setTimeout(() => this.isCopied.set(false), 2000);
      });
    }
  }

  copyRadicado(): void {
    const rad = this.generatedRadicado();
    if (!rad) return;

    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(rad).then(() => {
        this.isCopied.set(true);
        setTimeout(() => this.isCopied.set(false), 2000);
      });
    }
  }

  resetForm(): void {
    this.requesterName.set('');
    this.requesterEmail.set('');
    this.requesterPhone.set('');
    this.spaceLocation.set('');
    this.category.set(this.availableCategories()[0]?.id ?? 'maintenance');
    this.description.set('');
    this.selectedFiles.set([]);
    this.errorMessage.set('');
    this.generatedRadicado.set('');
    this.generatedToken.set('');
    this.formViewMode.set('form');
  }

  formatDate(isoString: string): string {
    try {
      const d = new Date(isoString);
      return this.dates.dateTime(d);
    } catch {
      return isoString;
    }
  }

  formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }
}
