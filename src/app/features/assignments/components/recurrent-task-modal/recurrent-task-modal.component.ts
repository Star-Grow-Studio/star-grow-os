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
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IconComponent } from '@shared/components/icon/icon.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import { AssignmentsService } from '../../services/assignments.service';
import type {
  CreateRecurrentTaskDto,
  RecurrentFrequency,
  RecurrentTask,
  UpdateRecurrentTaskDto,
} from '../../models/assignment.model';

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
  imports: [CommonModule, FormsModule, IconComponent, SelectComponent],
  templateUrl: './recurrent-task-modal.component.html',
  styleUrl: './recurrent-task-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecurrentTaskModalComponent {
  private readonly assignmentsService = inject(AssignmentsService);

  readonly isOpen = input<boolean>(false);
  readonly task = input<RecurrentTask | null>(null);
  readonly prefillTemplate = input<RecurrentTask | null>(null);

  readonly closeModal = output<void>();
  readonly saved = output<RecurrentTask>();

  protected readonly projectId = signal<string>('p-1');
  protected readonly areaId = signal<string>('area-101');
  protected readonly defaultEmployee = signal<string>('collab-2');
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
    return existing !== null && this.assignmentsService.getRecurrentTaskState(existing) === 'pending_config';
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

  protected readonly projectOptions: readonly SelectOption[] = [
    { value: 'p-1', label: 'Conjunto Residencial Nuvolí 53 · P-1042' },
    { value: 'p-2', label: 'CC Portal Del Prado · P-1045' },
    { value: 'p-3', label: 'Torre Empresarial · P-1038' },
    { value: 'p-4', label: 'Teatro Amira de la Rosa · P-1050' },
    { value: 'p-5', label: 'Hospital Barranquilla · P-1052' },
  ];

  protected readonly areaOptions = computed<readonly SelectOption[]>(() => {
    const pid = this.projectId();
    if (pid === 'p-1') {
      return [
        { value: 'area-101', label: 'Torre Residencial A' },
        { value: 'area-102', label: 'Zonas Comunes y Recreación' },
      ];
    }
    if (pid === 'p-2') {
      return [
        { value: 'area-201', label: 'Plaza Central' },
        { value: 'area-202', label: 'Locales Comerciales' },
      ];
    }
    if (pid === 'p-3') {
      return [
        { value: 'area-301', label: 'Pisos Corporativos' },
        { value: 'area-302', label: 'Estacionamientos' },
      ];
    }
    if (pid === 'p-5') {
      return [
        { value: 'area-501', label: 'Urgencias y Pabellón A' },
        { value: 'area-502', label: 'Consulta Externa' },
      ];
    }
    return [{ value: 'area-gen', label: 'Área General de Obra' }];
  });

  protected readonly collaboratorOptions: readonly SelectOption[] = [
    { value: 'collab-2', label: 'Laura Gómez (Coordinación técnica)' },
    { value: 'collab-1', label: 'Carlos Pérez (Responsable del proyecto)' },
    { value: 'collab-3', label: 'Andrés Ruiz (Supervisión de obra)' },
  ];

  protected readonly schedulePreviewLabel = computed<string>(() => {
    const freq = this.frequency();
    const dayLabels = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'] as const;

    if (freq === 'monthly') {
      return `Mensual (Día ${this.dayOfMonth()} de cada mes)`;
    }

    const sorted = [...this.daysOfWeek()].sort((a, b) => a - b);
    if (freq === 'weekly') {
      const names = (sorted.length > 0 ? sorted : [1]).map((d) => dayLabels[d]).join(', ');
      return `Semanal (${names})`;
    }

    if (sorted.length === 7) return 'Diaria (Todos los días)';
    if (sorted.join(',') === '1,2,3,4,5') return 'Diaria (Lunes a Viernes)';
    if (sorted.join(',') === '1,2,3,4,5,6') return 'Diaria (Lunes a Sábado)';
    const names = (sorted.length > 0 ? sorted : [1, 2, 3, 4, 5]).map((d) => dayLabels[d]).join(', ');
    return `Diaria (${names})`;
  });

  constructor() {
    effect(() => {
      if (!this.isOpen()) return;

      const existing = this.task();
      const prefill = this.prefillTemplate();
      const source = existing ?? prefill;

      if (source) {
        this.projectId.set(source.projectId || 'p-1');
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
        const isPending = existing
          ? this.assignmentsService.getRecurrentTaskState(existing) === 'pending_config'
          : true;
        this.isActive.set(isPending ? true : source.isActive !== false);
      } else {
        this.projectId.set('p-1');
        this.areaId.set('area-101');
        this.defaultEmployee.set('collab-2');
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

  protected onProjectChange(newProjectId: string): void {
    this.projectId.set(newProjectId);
    const validAreas = this.areaOptions();
    if (validAreas.length > 0) {
      this.areaId.set(validAreas[0].value);
    }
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
    const trimmedTitle = this.title().trim();
    if (!trimmedTitle) {
      this.errorMessage.set('El título de la tarea recurrente es obligatorio.');
      return;
    }

    if (!this.areaId().trim()) {
      this.errorMessage.set('Selecciona el área operativa donde se ejecutará la tarea.');
      return;
    }

    if (!this.defaultEmployee().trim()) {
      this.errorMessage.set('Asigna un colaborador predeterminado para la programación.');
      return;
    }

    const minutes = Math.max(5, Number(this.estimatedMinutes()) || 45);
    const current = this.task();

    if (current) {
      const updateDto: UpdateRecurrentTaskDto = {
        projectId: this.projectId(),
        areaId: this.areaId(),
        defaultEmployee: this.defaultEmployee(),
        title: trimmedTitle,
        description: this.description().trim(),
        estimatedMinutes: minutes,
        frequency: this.frequency(),
        daysOfWeek: this.frequency() !== 'monthly' ? this.daysOfWeek() : undefined,
        dayOfMonth: this.frequency() === 'monthly' ? this.dayOfMonth() : undefined,
        isActive: this.isActive(),
        isTemplate: true,
      };
      const updated = this.assignmentsService.updateRecurrentTask(current.id, updateDto);
      if (updated) {
        this.saved.emit(updated);
        this.closeModal.emit();
      }
    } else {
      const createDto: CreateRecurrentTaskDto = {
        projectId: this.projectId(),
        areaId: this.areaId(),
        defaultEmployee: this.defaultEmployee(),
        title: trimmedTitle,
        description: this.description().trim(),
        estimatedMinutes: minutes,
        frequency: this.frequency(),
        daysOfWeek: this.frequency() !== 'monthly' ? this.daysOfWeek() : undefined,
        dayOfMonth: this.frequency() === 'monthly' ? this.dayOfMonth() : undefined,
        isActive: this.isActive(),
        isTemplate: true,
      };
      const created = this.assignmentsService.createRecurrentTask(createDto);
      if (created) {
        this.saved.emit(created);
        this.closeModal.emit();
      }
    }
  }
}
