import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IconComponent } from '@shared/components/icon/icon.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import { ApiService } from '@core/http/api.service';

import { AreasService } from '../../../projects/services/areas.service';
import type { RecurrentFrequency, RecurrentTask } from '../../models/assignment.model';
import { AssignmentsApiService } from '../../services/assignments-api.service';
import {
  RecurrentTasksApiService,
  periodicityLabel,
  type RecurrentTaskRow,
} from '../../services/recurrent-tasks-api.service';
import { ButtonComponent } from '@shared/components/button/button.component';
import { NumberFieldComponent } from '@shared/components/number-field/number-field.component';
import { SheetDragDirective } from '@shared/directives/sheet-drag.directive';

interface WeekdayOption {
  readonly index: number;
  readonly short: string;
  readonly label: string;
}

const WEEKDAYS: readonly WeekdayOption[] = [
  { index: 1, short: 'Lun', label: 'Lunes' },
  { index: 2, short: 'Mar', label: 'Martes' },
  { index: 3, short: 'Mié', label: 'Miércoles' },
  { index: 4, short: 'Jue', label: 'Jueves' },
  { index: 5, short: 'Vie', label: 'Viernes' },
  { index: 6, short: 'Sáb', label: 'Sábado' },
  { index: 0, short: 'Dom', label: 'Domingo' },
];

@Component({
  selector: 'sg-recurrent-task-modal',
  standalone: true,
  imports: [SheetDragDirective, NumberFieldComponent, ButtonComponent, CommonModule, FormsModule, IconComponent, SelectComponent],
  templateUrl: './recurrent-task-modal.component.html',
  styleUrl: './recurrent-task-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecurrentTaskModalComponent {
  private readonly service = inject(RecurrentTasksApiService);
  private readonly api = inject(ApiService);
  private readonly areasService = inject(AreasService);
  private readonly assignmentsApi = inject(AssignmentsApiService);

  readonly isOpen = input<boolean>(false);
  readonly task = input<RecurrentTask | null>(null);
  readonly prefillTemplate = input<RecurrentTask | null>(null);

  readonly closeModal = output<void>();
  readonly saved = output<RecurrentTask>();
  protected readonly saving = signal(false);

  protected readonly projectId = signal<string>('');
  protected readonly areaId = signal<string>('');
  protected readonly defaultEmployee = signal<string>('');
  protected readonly title = signal<string>('');
  protected readonly description = signal<string>('');
  protected readonly frequency = signal<RecurrentFrequency>('daily');
  protected readonly daysOfWeek = signal<readonly number[]>([1, 2, 3, 4, 5]);
  protected readonly dayOfMonth = signal<number>(1);
  protected readonly estimatedMinutes = signal<number>(45);
  protected readonly isActive = signal<boolean>(true);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly isEditMode = computed(() => this.task() !== null);
  protected readonly isCompletingConfig = computed(() => {
    const existing = this.task();
    return existing !== null && !(existing as RecurrentTaskRow).configured;
  });

  protected readonly weekdays = WEEKDAYS;
  protected readonly minutePresets: readonly number[] = [15, 30, 45, 60, 120, 180];
  protected readonly monthDayPresets: readonly number[] = [1, 10, 15, 28];

  protected readonly frequencyOptions: readonly {
    readonly value: RecurrentFrequency;
    readonly label: string;
  }[] = [
    { value: 'daily', label: 'Diaria' },
    { value: 'weekly', label: 'Semanal' },
    { value: 'monthly', label: 'Mensual' },
  ];

  protected readonly projectOptions = signal<readonly SelectOption[]>([]);
  protected readonly collaboratorOptions = signal<readonly SelectOption[]>([]);
  private readonly loadedProject = signal('');

  protected readonly areaOptions = computed<readonly SelectOption[]>(() => {
    const id = this.loadedProject();
    return [
      { value: '', label: 'Área general del proyecto' },
      ...(id && id === this.projectId() ? this.areasService.optionsOf(id) : []),
    ];
  });

  protected readonly schedulePreviewLabel = computed<string>(() =>
    periodicityLabel(this.frequency(), this.daysOfWeek(), this.dayOfMonth()),
  );

  constructor() {
    this.api
      .get<{ items: { id: string; name: string; code: string }[] }>('/projects', { params: { limit: 100 } })
      .subscribe((page) =>
        this.projectOptions.set(page.items.map((p) => ({ value: p.id, label: `${p.name} · ${p.code}` }))),
      );
    this.assignmentsApi
      .assignees()
      .subscribe((people) =>
        this.collaboratorOptions.set(people.map((p) => ({ value: p.userId, label: p.name }))),
      );

    effect(() => {
      if (!this.isOpen()) return;

      const existing = this.task();
      const prefill = this.prefillTemplate();
      const source = existing ?? prefill;

      if (source) {
        this.projectId.set(source.projectId);
        untracked(() => this.loadAreas(source.projectId));
        this.areaId.set(source.areaId || '');
        this.defaultEmployee.set(source.defaultEmployee || '');
        this.title.set(existing ? source.title : `${source.title} (Copia)`);
        this.description.set(source.description || '');
        this.frequency.set(source.periodicity.frequency);
        this.daysOfWeek.set(
          source.periodicity.daysOfWeek && source.periodicity.daysOfWeek.length > 0
            ? [...source.periodicity.daysOfWeek]
            : [1, 2, 3, 4, 5],
        );
        this.dayOfMonth.set(source.periodicity.dayOfMonth ?? 1);
        this.estimatedMinutes.set(source.estimatedMinutes || 45);
        // Al completar configuración pendiente o usar plantilla base, sugerimos activar por defecto.
        const isPending = existing ? !(existing as RecurrentTaskRow).configured : true;
        this.isActive.set(isPending ? true : source.isActive !== false);
      } else {
        this.projectId.set('');
        this.areaId.set('');
        this.defaultEmployee.set('');
        this.title.set('');
        this.description.set('');
        this.frequency.set('daily');
        this.daysOfWeek.set([1, 2, 3, 4, 5]);
        this.dayOfMonth.set(1);
        this.estimatedMinutes.set(45);
        this.isActive.set(true);
      }

      this.errorMessage.set(null);
    });
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.isOpen()) {
      this.closeModal.emit();
    }
  }

  protected onProjectChange(projectId: string): void {
    this.projectId.set(projectId);
    this.areaId.set('');
    this.errorMessage.set(null);
    this.loadAreas(projectId);
  }

  private loadAreas(projectId: string): void {
    if (!projectId) return;
    this.areasService.load(projectId).subscribe(() => this.loadedProject.set(projectId));
  }

  protected setFrequency(freq: RecurrentFrequency): void {
    this.frequency.set(freq);
    if (freq === 'weekly' && this.daysOfWeek().length === 0) {
      this.daysOfWeek.set([1]);
    } else if (freq === 'daily' && this.daysOfWeek().length === 0) {
      this.daysOfWeek.set([1, 2, 3, 4, 5]);
    }
  }

  protected toggleDay(dayIndex: number): void {
    this.daysOfWeek.update((curr) => {
      if (curr.includes(dayIndex)) {
        // Mantener al menos 1 día seleccionado
        return curr.length > 1 ? curr.filter((d) => d !== dayIndex) : curr;
      }
      return [...curr, dayIndex];
    });
  }

  protected applyDayPreset(days: readonly number[]): void {
    this.daysOfWeek.set([...days]);
  }

  protected isDayPresetActive(days: readonly number[]): boolean {
    const curr = [...this.daysOfWeek()].sort((a, b) => a - b);
    const target = [...days].sort((a, b) => a - b);
    return curr.length === target.length && curr.every((d, i) => d === target[i]);
  }

  protected onSubmit(): void {
    if (this.saving()) return;
    const title = this.title().trim();
    const problem =
      title.length < 2
        ? 'El título de la tarea recurrente es obligatorio.'
        : !this.projectId()
          ? 'Selecciona el proyecto.'
          : !this.defaultEmployee()
            ? 'Asigna un colaborador predeterminado para la programación.'
            : null;
    this.errorMessage.set(problem);
    if (problem) return;

    const monthly = this.frequency() === 'monthly';
    this.saving.set(true);
    this.service
      .save(this.task()?.id ?? null, {
        projectId: this.projectId(),
        areaId: this.areaId() || undefined,
        assigneeId: this.defaultEmployee(),
        title,
        description: this.description().trim() || undefined,
        estimatedMinutes: Math.max(5, Number(this.estimatedMinutes()) || 45),
        frequency: this.frequency(),
        daysOfWeek: monthly ? undefined : this.daysOfWeek(),
        dayOfMonth: monthly ? Number(this.dayOfMonth()) || 1 : undefined,
        isActive: this.isActive(),
      })
      .subscribe({
        next: (task) => {
          this.saving.set(false);
          this.saved.emit(task);
          this.closeModal.emit();
        },
        error: (error: { userMessage?: string }) => {
          this.saving.set(false);
          this.errorMessage.set(error.userMessage ?? 'No se pudo guardar la tarea.');
        },
      });
  }
}
