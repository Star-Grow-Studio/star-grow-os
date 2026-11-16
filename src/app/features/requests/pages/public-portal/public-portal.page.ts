import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { IconComponent } from '@shared/components/icon/icon.component';
import { BadgeComponent } from '@shared/components/badge/badge.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import { PublicRequestsService } from '../../services/public-requests.service';
import type {
  ContactLookupType,
  CreatePublicRequestDto,
  ProjectPortalConfig,
  PublicRequestSummary,
  RequestCategory,
  RequestStatus,
  StatusMetadata,
} from '../../models/request.model';
import { REQUEST_CATEGORY_LABELS, REQUEST_STATUS_MAP } from '../../models/request.model';

export type PortalTab = 'create' | 'my_requests' | 'direct_radicado';

@Component({
  selector: 'sg-public-portal-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, IconComponent, BadgeComponent, SelectComponent],
  templateUrl: './public-portal.page.html',
  styleUrl: './public-portal.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicPortalPage {
  private readonly publicRequestsService: PublicRequestsService;
  private readonly router: Router;
  private readonly route?: ActivatedRoute;

  // Signal del slug de ruta (/solicitudes/:slug)
  readonly slug = signal<string>('nuvoli-53');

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
    Array<{ name: string; sizeBytes: number; mimeType: string; url: string }>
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
  readonly simulatedOtpBanner = signal<string | null>(null);
  readonly remainingAttempts = signal<number>(5);
  readonly lookupResults = signal<readonly PublicRequestSummary[]>([]);

  // Consulta directa por código de radicado o token
  readonly directQueryInput = signal('');
  readonly directQueryError = signal('');

  constructor(
    publicRequestsService?: PublicRequestsService,
    router?: Router,
    route?: ActivatedRoute
  ) {
    if (publicRequestsService) {
      this.publicRequestsService = publicRequestsService;
    } else {
      try {
        this.publicRequestsService = inject(PublicRequestsService);
      } catch {
        this.publicRequestsService = new PublicRequestsService();
      }
    }

    if (router) {
      this.router = router;
    } else {
      try {
        this.router = inject(Router);
      } catch {
        this.router = undefined as any;
      }
    }

    if (route) {
      this.route = route;
    } else {
      try {
        this.route = inject(ActivatedRoute, { optional: true }) ?? undefined;
      } catch {
        this.route = undefined;
      }
    }

    const routeSlug = this.route?.snapshot?.paramMap?.get('slug');
    if (routeSlug) {
      this.slug.set(routeSlug);
    }
  }

  readonly config = computed<ProjectPortalConfig | null>(() => {
    return this.publicRequestsService.getPortalConfig(this.slug());
  });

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

    const filesArray = Array.from(target.files);
    const mapped = filesArray.map((f) => ({
      name: f.name,
      sizeBytes: f.size,
      mimeType: f.type || 'application/octet-stream',
      url: URL.createObjectURL(f),
    }));

    this.selectedFiles.update((current) => [...current, ...mapped]);
    target.value = '';
  }

  removeFile(index: number): void {
    this.selectedFiles.update((current) => current.filter((_, i) => i !== index));
  }

  async onSubmit(): Promise<void> {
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

    this.isSubmitting.set(true);

    try {
      const payload: CreatePublicRequestDto = {
        requesterName: this.requesterName(),
        requesterEmail: this.requesterEmail() || undefined,
        requesterPhone: this.requesterPhone() || undefined,
        spaceLocation: this.spaceLocation(),
        category: this.category(),
        description: this.description(),
        attachments: this.selectedFiles(),
      };

      const result = await this.publicRequestsService.submitRequest(this.slug(), payload);

      if (result.success && result.radicado && result.trackingToken) {
        this.generatedRadicado.set(result.radicado);
        this.generatedToken.set(result.trackingToken);
        this.formViewMode.set('success');
      } else {
        this.errorMessage.set(result.error || 'Ocurrió un error al registrar la solicitud.');
      }
    } catch {
      this.errorMessage.set('Ocurrió un error de conexión al enviar tu solicitud.');
    } finally {
      this.isSubmitting.set(false);
    }
  }

  // Métodos de consulta de solicitudes (Req 3.4)
  setLookupContactType(type: ContactLookupType): void {
    this.lookupContactType.set(type);
    this.lookupContactValue.set('');
    this.lookupOtpCode.set('');
    this.lookupError.set('');
    this.lookupFeedback.set('');
    this.simulatedOtpBanner.set(null);
    this.lookupStep.set('input');
  }

  async onRequestVerificationCode(): Promise<void> {
    this.lookupError.set('');
    this.lookupFeedback.set('');
    this.simulatedOtpBanner.set(null);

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
      const cleanPhone = val.replace(/[^0-9]/g, '');
      if (cleanPhone.length < 7) {
        this.lookupError.set('El teléfono debe tener al menos 7 dígitos.');
        return;
      }
    }

    this.isRequestingCode.set(true);
    try {
      const res = await this.publicRequestsService.requestVerificationCode(
        this.slug(),
        this.lookupContactType(),
        val
      );

      if (!res.success) {
        this.lookupError.set(res.message);
        if (res.remainingAttempts !== undefined) {
          this.remainingAttempts.set(res.remainingAttempts);
        }
      } else {
        this.lookupFeedback.set(res.message);
        if (res.simulatedCode) {
          this.simulatedOtpBanner.set(res.simulatedCode);
          this.lookupOtpCode.set(res.simulatedCode); // Autocompletado asistido para demostración
        }
        this.lookupStep.set('otp');
      }
    } catch {
      this.lookupError.set('Error de conexión al solicitar el código de verificación.');
    } finally {
      this.isRequestingCode.set(false);
    }
  }

  async onVerifyAndLookup(): Promise<void> {
    this.lookupError.set('');
    const code = this.lookupOtpCode().trim();
    if (!code) {
      this.lookupError.set('Por favor ingresa el código de 6 dígitos.');
      return;
    }

    this.isVerifyingCode.set(true);
    try {
      const res = await this.publicRequestsService.verifyAndLookupRequests(
        this.slug(),
        this.lookupContactType(),
        this.lookupContactValue().trim(),
        code
      );

      if (!res.success) {
        this.lookupError.set(res.error || 'Código incorrecto.');
      } else {
        this.lookupResults.set(res.requests ?? []);
        this.lookupStep.set('results');
      }
    } catch {
      this.lookupError.set('Error de conexión al verificar el código.');
    } finally {
      this.isVerifyingCode.set(false);
    }
  }

  resetLookup(): void {
    this.lookupContactValue.set('');
    this.lookupOtpCode.set('');
    this.lookupError.set('');
    this.lookupFeedback.set('');
    this.simulatedOtpBanner.set(null);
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
    this.category.set('maintenance');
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
      return new Intl.DateTimeFormat('es-CO', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(d);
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
