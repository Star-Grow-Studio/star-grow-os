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
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IconComponent } from '@shared/components/icon/icon.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import { AssignmentsService } from '../../services/assignments.service';
import type {
  AssignmentItem,
  AssignmentPriority,
  CreateAssignmentDto,
  UpdateAssignmentDto,
} from '../../models/assignment.model';
import { DateFieldComponent } from '@shared/components/date-field/date-field.component';
import { ButtonComponent } from '@shared/components/button/button.component';
import { NumberFieldComponent } from '@shared/components/number-field/number-field.component';

@Component({
  selector: 'sg-assignment-form-modal',
  standalone: true,
  imports: [NumberFieldComponent, ButtonComponent, DateFieldComponent, CommonModule, FormsModule, IconComponent, SelectComponent],
  templateUrl: './assignment-form-modal.component.html',
  styleUrl: './assignment-form-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AssignmentFormModalComponent {
  private readonly assignmentsService = inject(AssignmentsService);

  readonly isOpen = input<boolean>(false);
  readonly assignment = input<AssignmentItem | null>(null);

  readonly closeModal = output<void>();
  readonly saved = output<AssignmentItem>();

  // Campos de formulario estructurados por secciones
  protected readonly projectId = signal<string>('p-1');
  protected readonly areaId = signal<string>('area-101');
  protected readonly subareaId = signal<string>('Piso 2 - Apartamentos 201 a 204');
  protected readonly collaboratorId = signal<string>('collab-2');
  protected readonly title = signal<string>('');
  protected readonly description = signal<string>('');
  protected readonly priority = signal<AssignmentPriority>('Alta');
  protected readonly startDateIso = signal<string>('2026-10-15');
  protected readonly dueDateIso = signal<string>('2026-10-30');
  protected readonly estimatedMinutes = signal<number>(120);
  protected readonly initialTasksText = signal<string>('');
  protected readonly errorMessage = signal<string | null>(null);

  readonly isEditMode = computed(() => this.assignment() !== null);

  readonly minutePresets: readonly number[] = [15, 30, 45, 60, 120, 180, 240];

  readonly projectOptions: readonly SelectOption[] = [
    { value: 'p-1', label: 'Conjunto Residencial Nuvolí 53 · P-1042' },
    { value: 'p-2', label: 'CC Portal Del Prado · P-1045' },
    { value: 'p-3', label: 'Torre Empresarial · P-1038' },
    { value: 'p-4', label: 'Teatro Amira de la Rosa · P-1050' },
    { value: 'p-5', label: 'Hospital Barranquilla · P-1052' },
  ];

  readonly areaOptions = computed<readonly SelectOption[]>(() => {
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
    return [
      { value: 'area-gen', label: 'Área General de Obra' },
    ];
  });

  readonly subareaOptions = computed<readonly SelectOption[]>(() => {
    const aid = this.areaId();
    if (aid === 'area-101') {
      return [
        { value: 'Lobby y Recepción', label: 'Lobby y Recepción' },
        { value: 'Piso 1 - Apartamentos 101 a 104', label: 'Piso 1 - Apartamentos 101 a 104' },
        { value: 'Piso 2 - Apartamentos 201 a 204', label: 'Piso 2 - Apartamentos 201 a 204' },
      ];
    }
    if (aid === 'area-102') {
      return [
        { value: 'Piscina y deck', label: 'Piscina y deck' },
        { value: 'Gimnasio y terraza', label: 'Gimnasio y terraza' },
      ];
    }
    if (aid === 'area-201') {
      return [
        { value: 'Locales Nivel 1', label: 'Locales Nivel 1' },
        { value: 'Plaza de Comidas', label: 'Plaza de Comidas' },
      ];
    }
    if (aid === 'area-501') {
      return [
        { value: 'Quirófanos', label: 'Quirófanos' },
        { value: 'Salas de espera', label: 'Salas de espera' },
      ];
    }
    return [
      { value: 'Sin subárea', label: 'Sin subárea específica' },
    ];
  });

  readonly collaboratorOptions: readonly SelectOption[] = [
    { value: 'collab-2', label: 'Laura Gómez (Coordinación técnica)' },
    { value: 'collab-1', label: 'Carlos Pérez (Responsable del proyecto)' },
    { value: 'collab-3', label: 'Andrés Ruiz (Supervisión de obra)' },
  ];

  readonly priorityOptions: readonly SelectOption[] = [
    { value: 'Alta', label: 'Alta' },
    { value: 'Media', label: 'Media' },
    { value: 'Baja', label: 'Baja' },
  ];

  constructor() {
    effect(() => {
      const item = this.assignment();
      if (item) {
        this.projectId.set(item.projectId);
        this.areaId.set(item.areaId || 'area-101');
        this.subareaId.set(item.subareaName || '');
        this.collaboratorId.set(item.collaboratorId);
        this.title.set(item.title);
        this.description.set(item.description || '');
        this.priority.set(item.priority);
        this.startDateIso.set(item.startDateIso || '2026-10-15');
        this.dueDateIso.set(item.dueDateIso || '2026-10-30');
        this.estimatedMinutes.set(item.estimatedMinutes || 120);
        this.initialTasksText.set(item.tasks.map((t) => t.title).join('\n'));
      } else {
        this.projectId.set('p-1');
        this.areaId.set('area-101');
        this.subareaId.set('Piso 2 - Apartamentos 201 a 204');
        this.collaboratorId.set('collab-2');
        this.title.set('');
        this.description.set('');
        this.priority.set('Alta');
        this.startDateIso.set('2026-10-15');
        this.dueDateIso.set('2026-10-30');
        this.estimatedMinutes.set(120);
        this.initialTasksText.set('');
      }
      this.errorMessage.set(null);
    });
  }

  setPresetMinutes(minutes: number): void {
    this.estimatedMinutes.set(minutes);
  }

  onProjectChange(newPid: string): void {
    this.projectId.set(newPid);
    const validAreas = this.areaOptions();
    if (validAreas.length > 0) {
      this.areaId.set(validAreas[0].value);
    }
  }

  onAreaChange(newAid: string): void {
    this.areaId.set(newAid);
    const validSubareas = this.subareaOptions();
    if (validSubareas.length > 0) {
      this.subareaId.set(validSubareas[0].value);
    }
  }

  onSubmit(): void {
    const rawTitle = this.title().trim();
    if (!rawTitle) {
      this.errorMessage.set('El título de la asignación es obligatorio.');
      return;
    }

    if (!this.dueDateIso()) {
      this.errorMessage.set('La fecha de vencimiento es obligatoria.');
      return;
    }

    const currentItem = this.assignment();
    if (currentItem) {
      const updateDto: UpdateAssignmentDto = {
        title: rawTitle,
        description: this.description().trim(),
        projectId: this.projectId(),
        areaId: this.areaId(),
        subareaId: this.subareaId(),
        collaboratorId: this.collaboratorId(),
        priority: this.priority(),
        startDateIso: this.startDateIso(),
        dueDateIso: this.dueDateIso(),
        estimatedMinutes: this.estimatedMinutes(),
      };
      const updated = this.assignmentsService.updateAssignment(currentItem.id, updateDto);
      if (updated) {
        this.saved.emit(updated);
        this.closeModal.emit();
      }
    } else {
      const parsedTasks = this.initialTasksText()
        .split('\n')
        .map((t) => t.trim())
        .filter((t) => t.length > 0);

      const createDto: CreateAssignmentDto = {
        projectId: this.projectId(),
        areaId: this.areaId(),
        subareaId: this.subareaId(),
        collaboratorId: this.collaboratorId(),
        title: rawTitle,
        description: this.description().trim(),
        priority: this.priority(),
        startDateIso: this.startDateIso(),
        dueDateIso: this.dueDateIso(),
        estimatedMinutes: this.estimatedMinutes(),
        initialTasks: parsedTasks.length > 0 ? parsedTasks : undefined,
      };
      const created = this.assignmentsService.createAssignment(createDto);
      this.saved.emit(created);
      this.closeModal.emit();
    }
  }
}
