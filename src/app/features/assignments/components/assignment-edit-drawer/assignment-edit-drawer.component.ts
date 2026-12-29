import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';

import { IconComponent } from '@shared/components/icon/icon.component';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import { DateFieldComponent } from '@shared/components/date-field/date-field.component';
import { NumberFieldComponent } from '@shared/components/number-field/number-field.component';

import {
  AssignmentsApiService,
  type Assignment,
  type Assignee,
} from '../../services/assignments-api.service';
import type { AssignmentPriority } from '../../models/assignment.model';
import { trackChanges } from '@shared/utils/unsaved-changes';

/** Campos que el cajón envía al guardar. Fechas en ISO `YYYY-MM-DD`. */
export interface AssignmentEditPayload {
  assigneeId: string;
  title: string;
  description: string;
  priority: AssignmentPriority;
  /** Vacío = sin fecha programada. */
  startDate: string;
  dueDate: string;
  estimatedMinutes: number | null;
}

/**
 * Aside de edición de una asignación (mismo patrón que `sg-project-edit-drawer`).
 * Solo edita lo que `PUT /assignments/:id` acepta: proyecto, área y estado quedan
 * fuera (las fotos se validan contra proyecto/área; el estado lo mueven los flujos).
 */
@Component({
  selector: 'sg-assignment-edit-drawer',
  standalone: true,
  imports: [SkeletonComponent, FormsModule, IconComponent, SelectComponent, DateFieldComponent, NumberFieldComponent],
  templateUrl: './assignment-edit-drawer.component.html',
  styleUrl: './assignment-edit-drawer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AssignmentEditDrawerComponent {
  private readonly api = inject(AssignmentsApiService);

  readonly assignment = input.required<Assignment>();
  readonly isOpen = input<boolean>(false);
  /** Mientras la petición está en curso se bloquea el formulario. */
  readonly isSaving = input<boolean>(false);
  /** Motivo del último intento fallido (p. ej. fecha límite en el pasado). */
  readonly errorMessage = input<string | null>(null);

  readonly closeDrawer = output<void>();
  readonly saveChanges = output<AssignmentEditPayload>();

  readonly title = signal('');
  readonly description = signal('');
  readonly assigneeId = signal('');
  readonly priority = signal<AssignmentPriority>('Media');
  readonly startDate = signal('');
  readonly dueDate = signal('');
  readonly estimatedMinutes = signal<number | null>(null);
  readonly validationError = signal<string | null>(null);

  readonly assignees = signal<readonly Assignee[]>([]);
  readonly assigneesLoading = signal(false);

  protected readonly priorityOptions: readonly SelectOption[] = [
    { value: 'Alta', label: 'Alta' },
    { value: 'Media', label: 'Media' },
    { value: 'Baja', label: 'Baja' },
  ];

  protected readonly assigneeOptions = computed<readonly SelectOption[]>(() => {
    const options = this.assignees().map((person) => ({
      value: person.userId,
      label: person.name,
    }));
    const item = this.assignment();
    // El responsable actual puede haber quedado inactivo: se mantiene en la lista.
    if (item && !options.some((option) => option.value === item.assigneeId)) {
      options.unshift({ value: item.assigneeId, label: item.assigneeName });
    }
    return options;
  });

  /** Aviso al reasignar: vuelve a pendiente para el nuevo responsable. */
  protected readonly reassigning = computed(() => {
    const item = this.assignment();
    return !!item && this.assigneeId() !== item.assigneeId;
  });

  /** Para rellenar solo al abrir: un refresco en vivo no debe pisar lo que se escribe. */
  private wasOpen = false;

  private readonly changes = trackChanges(() => [
    this.title(),
    this.description(),
    this.assigneeId(),
    this.priority(),
    this.startDate(),
    this.dueDate(),
    this.estimatedMinutes(),
  ], () => this.isOpen());

  constructor() {
    effect(() => {
      const open = this.isOpen();
      if (open && !this.wasOpen) {
        const item = this.assignment();
        this.title.set(item.title);
        this.description.set(item.description ?? '');
        this.assigneeId.set(item.assigneeId);
        this.priority.set(item.priority);
        this.startDate.set(item.startDate ?? '');
        this.dueDate.set(item.dueDate);
        this.estimatedMinutes.set(item.estimatedMinutes);
        this.validationError.set(null);
        this.changes.start();
        this.loadAssignees();
      }
      this.wasOpen = open;
    });
  }

  /** Pide los colaboradores activos de la empresa (para reasignar). */
  private loadAssignees(): void {
    if (this.assigneesLoading()) return;
    this.assigneesLoading.set(true);
    this.api.assignees().subscribe({
      next: (people) => {
        this.assignees.set(people);
        this.assigneesLoading.set(false);
      },
      // Sin aviso: al menos queda el responsable actual para guardar.
      error: () => this.assigneesLoading.set(false),
    });
  }

  protected onPriorityChanged(value: string): void {
    this.priority.set(value as AssignmentPriority);
  }

  protected onClose(): void {
    if (!this.isSaving()) this.changes.leave(() => this.closeDrawer.emit());
  }

  protected onSave(): void {
    if (this.isSaving()) return;

    const payload: AssignmentEditPayload = {
      assigneeId: this.assigneeId(),
      title: this.title().trim(),
      description: this.description().trim(),
      priority: this.priority(),
      startDate: this.startDate(),
      dueDate: this.dueDate(),
      estimatedMinutes: this.estimatedMinutes(),
    };

    const problem = this.validate(payload);
    this.validationError.set(problem);
    if (!problem) this.saveChanges.emit(payload);
  }

  /** Espejo de las reglas del backend (título, fecha límite y coherencia de fechas). */
  private validate(payload: AssignmentEditPayload): string | null {
    if (payload.title.length < 2) return 'El título debe tener al menos 2 caracteres.';
    if (!payload.dueDate) return 'La fecha límite es obligatoria.';
    if (payload.startDate && payload.startDate > payload.dueDate) {
      return 'La fecha límite no puede ser anterior a la fecha programada.';
    }
    return null;
  }
}
