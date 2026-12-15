import { DOCUMENT } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';

import { ConfirmDialogComponent } from '@shared/components/confirm-dialog/confirm-dialog.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import {
  DateRangePickerComponent,
  type DateRangeValue,
} from '@shared/components/date-range-picker/date-range-picker.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import {
  DEFAULT_RADIUS_METERS,
  PROJECT_CODE_PATTERN,
  PROJECT_EMAIL_MAX_LENGTH,
  PROJECT_EMAIL_PATTERN,
  RADIUS_OPTIONS,
} from '../../models/project.rules';
import { ApiService } from '@core/http/api.service';
import { NotificationService } from '@core/notifications';
import { LocationPickerComponent } from '@shared/components/location-picker/location-picker.component';
import type { GeoPoint } from '@shared/components/location-picker/map-math';
import { ProjectPhotosService } from '../../services/project-photos.service';
import { ProjectsService } from '../../services/projects.service';
import type { CreateProjectPhotoDto, ProjectStatus } from '../../models/project.model';
import { applyPhotosUploadedActivity } from '../../utils/project-mutations.util';
import { dateToIso, isoToDate, todayIso } from '../../utils/project-dates.util';
import { projectErrorMessage } from '../../utils/project-errors.util';

/** Duración por defecto del cronograma de un proyecto nuevo. */
const DEFAULT_DURATION_DAYS = 30;
const NAME_MIN_LENGTH = 2;
const DESCRIPTION_MAX_LENGTH = 5000;

/** Campos validables y el `id` del control al que se lleva el foco si fallan. */
const FIELD_IDS = {
  name: 'project-name',
  code: 'project-code',
  client: 'project-client',
  owner: 'project-owner',
  ownerEmail: 'project-owner-email',
  dates: '',
} as const;
type FieldKey = keyof typeof FIELD_IDS;
const FIELD_ORDER = Object.keys(FIELD_IDS) as FieldKey[];

function defaultEndIso(): string {
  const end = isoToDate(todayIso())!;
  end.setDate(end.getDate() + DEFAULT_DURATION_DAYS);
  return dateToIso(end);
}

interface UploadedProjectPhotoItem {
  id: string;
  file?: File;
  previewUrl: string;
  name: string;
  sizeLabel: string;
  code: string;
}

@Component({
  selector: 'sg-project-new-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    IconComponent,
    ConfirmDialogComponent,
    DateRangePickerComponent,
    SelectComponent,
    LocationPickerComponent,
  ],
  templateUrl: './project-new.page.html',
  styleUrl: './project-new.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectNewPage implements AfterViewInit {
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);
  private readonly document = inject(DOCUMENT);
  private readonly projectsService = inject(ProjectsService);
  private readonly photosService = inject(ProjectPhotosService);
  private readonly notifications = inject(NotificationService);

  protected readonly emailMaxLength = PROJECT_EMAIL_MAX_LENGTH;
  protected readonly descriptionMaxLength = DESCRIPTION_MAX_LENGTH;
  protected readonly fieldIds = FIELD_IDS;

  // Campos del formulario
  protected readonly name = signal('');
  protected readonly code = signal('');
  protected readonly client = signal('');
  protected readonly owner = signal('');
  protected readonly ownerEmail = signal('');
  protected readonly status = signal<ProjectStatus>('in_progress');
  protected readonly description = signal('');
  // Fechas ISO `YYYY-MM-DD`; el selector trabaja con `Date` local.
  protected readonly startDate = signal(todayIso());
  protected readonly endDate = signal(defaultEndIso());
  protected readonly startDateValue = computed(() => isoToDate(this.startDate()) ?? undefined);
  protected readonly endDateValue = computed(() => isoToDate(this.endDate()) ?? undefined);

  // Ubicación (opcional): centro y radio del perímetro de evidencias.
  protected readonly location = signal<GeoPoint | null>(null);
  protected readonly radius = signal(DEFAULT_RADIUS_METERS);
  protected readonly radiusOptions = RADIUS_OPTIONS;

  // Validación: un error se muestra cuando el usuario ya pasó por el campo o intentó guardar.
  private readonly touched = signal<ReadonlySet<FieldKey>>(new Set());
  private readonly submitAttempted = signal(false);
  /** Rechazo del servidor asociado al código (duplicado); se borra al editarlo. */
  private readonly serverCodeError = signal<string | null>(null);

  protected readonly errors = computed<Partial<Record<FieldKey, string>>>(() => {
    const name = this.name().trim();
    const code = this.code().trim();
    const email = this.ownerEmail().trim();
    const errors: Partial<Record<FieldKey, string>> = {};

    if (!name) errors.name = 'Escribe el nombre del proyecto.';
    else if (name.length < NAME_MIN_LENGTH) {
      errors.name = `El nombre debe tener al menos ${NAME_MIN_LENGTH} caracteres.`;
    }

    if (!code) errors.code = 'Indica un código para identificar el proyecto.';
    else if (!PROJECT_CODE_PATTERN.test(code)) {
      errors.code = 'Usa solo letras, números, guiones y guion bajo (máximo 50 caracteres).';
    } else if (this.serverCodeError()) errors.code = this.serverCodeError()!;

    if (!this.client().trim()) errors.client = 'Indica el cliente o contratante.';
    if (!this.owner().trim()) errors.owner = 'Indica quién es el responsable del proyecto.';
    if (email && !PROJECT_EMAIL_PATTERN.test(email)) {
      errors.ownerEmail = 'Escribe un correo válido, por ejemplo nombre@empresa.com.';
    }
    if (this.endDate() < this.startDate()) {
      errors.dates = 'La fecha de fin no puede ser anterior a la de inicio.';
    }
    return errors;
  });

  /** Error de un campo, solo si ya corresponde mostrarlo. */
  protected fieldError(field: FieldKey): string | null {
    const visible = this.submitAttempted() || this.touched().has(field);
    return (visible && this.errors()[field]) || null;
  }

  protected touch(field: FieldKey): void {
    this.touched.update((set) => new Set(set).add(field));
  }

  /** Código sugerido a partir del tamaño del portafolio; el usuario puede reemplazarlo. */
  private readonly suggestedCode = computed(
    () => `P-${String(this.projectsService.summary().total + 1).padStart(3, '0')}`,
  );
  private codeEdited = false;

  // Salir sin guardar: lo escrito o las fotos elegidas se perderían.
  protected readonly hasUnsavedChanges = computed(
    () =>
      !!(
        this.name().trim() ||
        this.client().trim() ||
        this.owner().trim() ||
        this.ownerEmail().trim() ||
        this.description().trim() ||
        this.photos().length ||
        this.location()
      ),
  );
  protected readonly leaveRequest = signal<((leave: boolean) => void) | null>(null);
  /** Tras guardar (o descartar) ya no hay nada que proteger. */
  private leaveAllowed = false;

  protected readonly formError = signal<string | null>(null);
  protected readonly isSubmitting = signal(false);

  // Fotos
  protected readonly photos = signal<readonly UploadedProjectPhotoItem[]>([]);
  protected readonly isDragging = signal(false);

  protected readonly statusOptions: readonly SelectOption[] = [
    { value: 'in_progress', label: 'En curso' },
    { value: 'not_started', label: 'Sin iniciar' },
  ];
  constructor() {
    this.projectsService.loadOverview();
    // Rellena el código mientras el usuario no lo haya tocado.
    effect(() => {
      const suggestion = this.suggestedCode();
      if (!this.codeEdited) this.code.set(suggestion);
    });
  }

  ngAfterViewInit(): void {
    // El primer dato que se pide es el nombre: el foco ya está donde hay que escribir.
    this.document.getElementById(FIELD_IDS.name)?.focus();
  }

  /**
   * Guard de salida: si hay datos sin guardar, pregunta antes de perderlos. Lo usa la ruta
   * (`canDeactivate`), por lo que cubre Cancelar, el breadcrumb, el menú y el botón Atrás.
   */
  canLeave(): boolean | Promise<boolean> {
    if (this.leaveAllowed || !this.hasUnsavedChanges()) return true;
    return new Promise<boolean>((resolve) => this.leaveRequest.set(resolve));
  }

  protected resolveLeave(leave: boolean): void {
    this.leaveRequest()?.(leave);
    this.leaveRequest.set(null);
  }

  protected onCodeChanged(value: string): void {
    this.codeEdited = true;
    this.serverCodeError.set(null);
    this.code.set(value);
  }

  protected onProjectDatesChanged(range: DateRangeValue): void {
    this.startDate.set(dateToIso(range.startDate));
    this.endDate.set(dateToIso(range.endDate));
    this.touch('dates');
  }

  protected onStatusChanged(val: string): void {
    this.status.set(val as ProjectStatus);
  }

  // ── Fotos ──────────────────────────────────────────────────────────────────

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(true);
  }

  protected onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);

    const files = event.dataTransfer?.files;
    if (files && files.length > 0) {
      this.processFiles(Array.from(files));
    }
  }

  protected onFileSelect(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.processFiles(Array.from(input.files));
      input.value = '';
    }
  }

  private processFiles(files: File[]): void {
    const validImageFiles = files.filter((f) => f.type.startsWith('image/'));

    validImageFiles.forEach((file, index) => {
      const reader = new FileReader();
      const currentCount = this.photos().length + index + 1;
      const code = `FOT-${String(currentCount + 20).padStart(3, '0')}`;

      reader.onload = (e) => {
        const previewUrl = (e.target?.result as string) || '';
        const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
        const sizeLabel = file.size > 1024 * 1024 ? `${sizeMb} MB` : `${Math.round(file.size / 1024)} KB`;

        const newPhoto: UploadedProjectPhotoItem = {
          id: `photo-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          file,
          previewUrl,
          name: file.name,
          sizeLabel,
          code,
        };

        this.photos.update((curr) => [...curr, newPhoto]);
      };

      reader.readAsDataURL(file);
    });
  }

  protected removePhoto(photoId: string): void {
    this.photos.update((curr) => curr.filter((p) => p.id !== photoId));
  }

  // ── Guardado ───────────────────────────────────────────────────────────────

  protected submit(): void {
    if (this.isSubmitting()) return;

    this.submitAttempted.set(true);
    this.formError.set(null);

    const firstInvalid = FIELD_ORDER.find((field) => this.errors()[field]);
    if (firstInvalid) {
      // Lleva al usuario al primer campo con problema en lugar de dejarlo buscándolo.
      const id = FIELD_IDS[firstInvalid];
      if (id) this.document.getElementById(id)?.focus();
      return;
    }

    this.isSubmitting.set(true);
    this.projectsService
      .create({
        code: this.code().trim(),
        name: this.name().trim(),
        client: this.client().trim(),
        owner: this.owner().trim(),
        ownerEmail: this.ownerEmail().trim() || undefined,
        status: this.status(),
        startDate: this.startDate(),
        endDate: this.endDate(),
        description: this.description().trim() || undefined,
      })
      .subscribe({
        // El proyecto ya existe: aunque alguna foto falle, se continúa al detalle y se avisa.
        next: (created) => {
          this.leaveAllowed = true;
          this.saveLocation(created.id);
        },
        error: (error) => {
          this.isSubmitting.set(false);
          this.showServerError(projectErrorMessage(error), error.kind);
        },
      });
  }

  /** Un código repetido se muestra junto al campo; el resto, en el aviso superior. */
  private showServerError(message: string, kind: string): void {
    if (kind === 'conflict' && /código/i.test(message)) {
      this.serverCodeError.set(message);
      this.document.getElementById(FIELD_IDS.code)?.focus();
      return;
    }
    this.formError.set(message);
  }

  /** Guarda el punto marcado y sigue con las fotos; si falla, el proyecto ya existe y se avisa. */
  private saveLocation(projectId: string): void {
    const point = this.location();
    if (!point) return this.uploadPhotos(projectId);
    this.api
      .put(
        `/projects/${encodeURIComponent(projectId)}/location`,
        { latitude: point.latitude, longitude: point.longitude, radiusMeters: this.radius() },
        { silentError: true },
      )
      .subscribe({
        next: () => this.uploadPhotos(projectId),
        error: () => {
          this.notifications.warning(
            'El proyecto se creó, pero no se pudo guardar su ubicación. Defínela desde el proyecto.',
            'Ubicación pendiente',
          );
          this.uploadPhotos(projectId);
        },
      });
  }

  /** Sube las fotos al servidor y continúa al detalle del proyecto recién creado. */
  private uploadPhotos(projectId: string): void {
    const staged = this.photos();
    const goToDetail = () => void this.router.navigate(['/app/projects', projectId]);
    if (staged.length === 0) return goToDetail();

    const dtos: CreateProjectPhotoDto[] = staged.map((p) => ({
      imageUrl: p.previewUrl,
      fileName: p.name,
    }));
    this.photosService.upload(projectId, dtos).subscribe(({ uploaded, failed }) => {
      if (uploaded.length > 0) {
        this.projectsService.mutateProject(projectId, (current) =>
          applyPhotosUploadedActivity(current, uploaded),
        );
      }
      if (failed.length > 0) {
        const detail = failed.map((f) => `«${f.fileName}»: ${f.message}`).join(' · ');
        this.notifications.warning(
          `El proyecto se creó, pero ${failed.length === 1 ? 'una fotografía no se pudo subir' : `${failed.length} fotografías no se pudieron subir`}. ${detail}`,
          'Fotografías pendientes',
        );
      }
      goToDetail();
    });
  }
}
