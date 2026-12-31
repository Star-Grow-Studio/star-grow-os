import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';

import { IconComponent } from '@shared/components/icon/icon.component';
import {
  DateRangePickerComponent,
  type DateRangeValue,
} from '@shared/components/date-range-picker/date-range-picker.component';
import { SegmentedComponent, type SegmentedOption } from '@shared/components/segmented/segmented.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import {
  PROJECT_STATUSES,
  PROJECT_STATUS_LABELS,
  type ProjectItem,
  type ProjectStatus,
} from '../../models/project.model';
import {
  PROJECT_CODE_PATTERN,
  PROJECT_EMAIL_MAX_LENGTH,
  PROJECT_EMAIL_PATTERN,
} from '../../models/project.rules';
import { dateToIso, isoToDate } from '../../utils/project-dates.util';
import { NumberFieldComponent } from '@shared/components/number-field/number-field.component';
import { trackChanges } from '@shared/utils/unsaved-changes';

/** Campos que el formulario envía al guardar. Fechas en ISO `YYYY-MM-DD`. */
export interface ProjectEditPayload {
  code: string;
  name: string;
  client: string;
  owner: string;
  /** Vacío = sin correo. */
  ownerEmail: string;
  status: ProjectStatus;
  /** Solo cuando es manual; en automático no se envía. */
  progress?: number;
  progressManual: boolean;
  startDate: string;
  endDate: string;
  description: string;
}

@Component({
  selector: 'sg-project-edit-drawer',
  standalone: true,
  imports: [SegmentedComponent, NumberFieldComponent, FormsModule, IconComponent, DateRangePickerComponent, SelectComponent],
  templateUrl: './project-edit-drawer.component.html',
  styleUrl: './project-edit-drawer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectEditDrawerComponent {
  protected readonly emailMaxLength = PROJECT_EMAIL_MAX_LENGTH;

  readonly project = input.required<ProjectItem>();
  readonly isOpen = input<boolean>(false);
  /** Mientras la petición está en curso se bloquea el formulario. */
  readonly isSaving = input<boolean>(false);
  /** Motivo del último intento fallido (p. ej. código duplicado). */
  readonly errorMessage = input<string | null>(null);

  readonly closeDrawer = output<void>();
  readonly saveChanges = output<ProjectEditPayload>();

  readonly code = signal('');
  readonly name = signal('');
  readonly client = signal('');
  readonly owner = signal('');
  readonly ownerEmail = signal('');
  readonly status = signal<ProjectStatus>('in_progress');
  readonly progress = signal(0);
  readonly progressManual = signal(false);
  protected readonly progressAuto = computed(() => this.project().progressAuto ?? 0);
  protected readonly progressModes: readonly SegmentedOption[] = [
    { value: 'auto', label: 'Automático' },
    { value: 'manual', label: 'Escribirlo a mano' },
  ];
  readonly startDate = signal('');
  readonly endDate = signal('');
  readonly description = signal('');
  readonly validationError = signal<string | null>(null);

  readonly startDateValue = computed(() => isoToDate(this.startDate()) ?? undefined);
  readonly endDateValue = computed(() => isoToDate(this.endDate()) ?? undefined);

  readonly statusOptions: readonly SelectOption[] = PROJECT_STATUSES.map((value) => ({
    value,
    label: PROJECT_STATUS_LABELS[value],
  }));

  private readonly changes = trackChanges(() => [
    this.code(),
    this.name(),
    this.client(),
    this.owner(),
    this.ownerEmail(),
    this.status(),
    this.progressManual(),
    this.progressManual() && this.progress(),
    this.startDate(),
    this.endDate(),
    this.description(),
  ], () => this.isOpen());

  constructor() {
    // Rellena el formulario al abrir el drawer o al cambiar de proyecto, no en cada
    // actualización del proyecto (para no pisar lo que el usuario esté escribiendo).
    effect(() => {
      if (!this.isOpen()) return;
      const p = this.project();
      this.code.set(p.code);
      this.name.set(p.name);
      this.client.set(p.client);
      this.owner.set(p.owner || '');
      this.ownerEmail.set(p.ownerEmail ?? '');
      this.status.set(p.status || 'in_progress');
      this.progress.set(p.progress ?? 0);
      this.progressManual.set(!!p.progressManual);
      this.startDate.set(p.startDate || '');
      this.endDate.set(p.endDate || '');
      this.description.set(p.description || '');
      this.validationError.set(null);
      this.changes.start();
    });
  }

  protected onStatusChanged(val: string): void {
    this.status.set(val as ProjectStatus);
  }

  protected onProgressChanged(value: number | string): void {
    const parsed = Math.round(Number(value));
    this.progress.set(Number.isFinite(parsed) ? Math.min(100, Math.max(0, parsed)) : 0);
  }

  protected onDatesRangeChanged(range: DateRangeValue): void {
    this.startDate.set(dateToIso(range.startDate));
    this.endDate.set(dateToIso(range.endDate));
  }

  protected onClose(): void {
    if (!this.isSaving()) this.changes.leave(() => this.closeDrawer.emit());
  }

  protected onSave(): void {
    if (this.isSaving()) return;

    const payload: ProjectEditPayload = {
      code: this.code().trim(),
      name: this.name().trim(),
      client: this.client().trim(),
      owner: this.owner().trim(),
      ownerEmail: this.ownerEmail().trim(),
      status: this.status(),
      progressManual: this.progressManual(),
      ...(this.progressManual() && { progress: this.progress() }),
      startDate: this.startDate(),
      endDate: this.endDate(),
      description: this.description().trim(),
    };

    const problem = this.validate(payload);
    this.validationError.set(problem);
    if (!problem) this.saveChanges.emit(payload);
  }

  private validate(p: ProjectEditPayload): string | null {
    if (p.name.length < 2) return 'El nombre debe tener al menos 2 caracteres.';
    if (!p.client) return 'Indica el cliente o contratante.';
    if (!p.owner) return 'Indica el responsable del proyecto.';
    if (p.ownerEmail && !PROJECT_EMAIL_PATTERN.test(p.ownerEmail)) {
      return 'El correo del responsable no es válido (ej. nombre@empresa.com).';
    }
    if (!PROJECT_CODE_PATTERN.test(p.code)) {
      return 'El código solo admite letras, números, guiones y guion bajo (máximo 50 caracteres).';
    }
    if (!isoToDate(p.startDate) || !isoToDate(p.endDate)) return 'Selecciona las fechas del proyecto.';
    if (p.endDate < p.startDate) return 'La fecha de fin no puede ser anterior a la de inicio.';
    return null;
  }
}
