import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IconComponent } from '@shared/components/icon/icon.component';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import { AreasService } from '../../services/areas.service';
import {
  ProjectTeamDirectoryService,
  type TeamDirectoryPerson,
} from '../../services/project-team-directory.service';
import type {
  CreateProjectTaskDto,
  ProjectItem,
  ProjectTaskPriority,
  ProjectTaskStatus,
} from '../../models/project.model';
import { DateFieldComponent } from '@shared/components/date-field/date-field.component';
import { SheetDragDirective } from '@shared/directives/sheet-drag.directive';

interface DraftTaskItem {
  readonly id: string;
  readonly dto: CreateProjectTaskDto;
  readonly dueDateLabel: string;
}

interface QuickDatePreset {
  readonly label: string;
  readonly iso: string;
}

type DirectoryState = 'idle' | 'loading' | 'ready' | 'error';

/** Valor del select cuando la tarea queda sin responsable. */
const UNASSIGNED = '';

const TASK_SUGGESTIONS: readonly string[] = [
  'Inspección inicial de obra',
  'Validar planos de ejecución',
  'Control de materiales en sitio',
  'Acta de seguimiento semanal',
];

const SHORT_MONTHS = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
] as const;

@Component({
  selector: 'sg-project-tasks-drawer',
  standalone: true,
  imports: [SkeletonComponent, SheetDragDirective, DateFieldComponent, CommonModule, FormsModule, IconComponent, SelectComponent],
  templateUrl: './project-tasks-drawer.component.html',
  styleUrl: './project-tasks-drawer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectTasksDrawerComponent {
  private readonly areasService = inject(AreasService);
  private readonly directoryService = inject(ProjectTeamDirectoryService);

  /** Personas activas del tenant (`GET /users`): única fuente de responsables. */
  protected readonly directory = signal<readonly TeamDirectoryPerson[]>([]);
  protected readonly directoryState = signal<DirectoryState>('idle');

  readonly isOpen = input<boolean>(false);
  readonly project = input.required<ProjectItem>();

  readonly closeDrawer = output<void>();
  readonly tasksSaved = output<readonly CreateProjectTaskDto[]>();

  private readonly nameInputRef = viewChild<ElementRef<HTMLInputElement>>('taskNameInput');

  // Form signals
  protected readonly taskName = signal('');
  protected readonly assignee = signal('');
  protected readonly areaValue = signal('__general__');
  protected readonly dueDateIso = signal('');
  protected readonly status = signal<ProjectTaskStatus>('pending');
  protected readonly priority = signal<ProjectTaskPriority>('medium');
  protected readonly description = signal('');
  protected readonly showNotes = signal(false);

  // Batch queue
  protected readonly draftTasks = signal<readonly DraftTaskItem[]>([]);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly suggestions = TASK_SUGGESTIONS;

  protected readonly statusOptions: readonly {
    readonly value: ProjectTaskStatus;
    readonly label: string;
  }[] = [
    { value: 'pending', label: 'Pendiente' },
    { value: 'in_progress', label: 'En curso' },
    { value: 'completed', label: 'Completada' },
  ];

  protected readonly priorityOptions: readonly {
    readonly value: ProjectTaskPriority;
    readonly label: string;
  }[] = [
    { value: 'low', label: 'Baja' },
    { value: 'medium', label: 'Media' },
    { value: 'high', label: 'Alta' },
  ];

  protected readonly quickDatePresets: readonly QuickDatePreset[] = [
    { label: 'Hoy', iso: this.offsetDateIso(0) },
    { label: 'Mañana', iso: this.offsetDateIso(1) },
    { label: '+3 días', iso: this.offsetDateIso(3) },
    { label: '+7 días', iso: this.offsetDateIso(7) },
  ];

  protected readonly areaOptions = computed<readonly SelectOption[]>(() => {
    const projectId = this.project().id;
    const hierarchy = this.areasService.getHierarchyByProject(projectId);
    const options: SelectOption[] = [{ value: '__general__', label: 'Área general del proyecto' }];

    for (const area of hierarchy) {
      options.push({ value: area.id, label: area.name });
      for (const sub of area.subareas) {
        options.push({ value: sub.id, label: `${area.name} › ${sub.name}` });
      }
    }

    return options;
  });

  protected readonly hasProjectAreas = computed<boolean>(() => this.areaOptions().length > 1);

  protected readonly assigneeOptions = computed<readonly SelectOption[]>(() => {
    const options: SelectOption[] = [{ value: UNASSIGNED, label: 'Sin asignar' }];
    const seen = new Set<string>();
    for (const person of this.directory()) {
      const key = person.name.toLowerCase();
      if (!person.name || seen.has(key)) continue;
      seen.add(key);
      options.push({ value: person.name, label: person.name });
    }
    return options;
  });

  protected readonly assigneeHint = computed<string | undefined>(() => {
    switch (this.directoryState()) {
      case 'error':
        return 'No se pudo cargar el directorio; la tarea quedará sin asignar.';
      case 'ready':
        return this.directory().length === 0 ? 'No hay colaboradores activos en la empresa.' : undefined;
      default:
        return undefined;
    }
  });

  protected readonly totalToCreateCount = computed<number>(() => {
    const queued = this.draftTasks().length;
    const hasCurrent = this.taskName().trim().length > 0 ? 1 : 0;
    return queued + hasCurrent;
  });

  protected readonly primaryButtonLabel = computed<string>(() => {
    const total = this.totalToCreateCount();
    if (total <= 1) {
      return 'Crear tarea';
    }
    return `Crear ${total} tareas`;
  });

  constructor() {
    effect(() => {
      if (this.isOpen()) {
        this.resetForm();
        this.loadDirectory();
        setTimeout(() => {
          this.nameInputRef()?.nativeElement?.focus();
        }, 120);
      }
    });
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.isOpen()) {
      this.onClose();
    }
  }

  protected onClose(): void {
    this.closeDrawer.emit();
  }

  protected applySuggestion(text: string): void {
    this.taskName.set(text);
    this.errorMessage.set(null);
    this.nameInputRef()?.nativeElement?.focus();
  }

  protected setQuickDate(iso: string): void {
    this.dueDateIso.set(iso);
  }

  protected toggleNotes(): void {
    this.showNotes.update((curr) => !curr);
  }

  protected addAnotherToQueue(): void {
    const dto = this.buildCurrentDto();
    if (!dto) {
      this.errorMessage.set('Escribe el nombre de la tarea antes de agregar otra a la lista.');
      this.nameInputRef()?.nativeElement?.focus();
      return;
    }

    const item: DraftTaskItem = {
      id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      dto,
      dueDateLabel: this.formatShortDate(dto.dueDateIso),
    };

    this.draftTasks.update((curr) => [...curr, item]);
    this.taskName.set('');
    this.description.set('');
    this.errorMessage.set(null);
    this.nameInputRef()?.nativeElement?.focus();
  }

  protected removeDraft(draftId: string): void {
    this.draftTasks.update((curr) => curr.filter((item) => item.id !== draftId));
  }

  protected onSubmit(): void {
    const queuedDtos = this.draftTasks().map((d) => d.dto);
    const hasCurrentInput = this.taskName().trim().length > 0;

    if (hasCurrentInput) {
      const currentDto = this.buildCurrentDto();
      if (!currentDto) return;
      const all = [...queuedDtos, currentDto];
      this.tasksSaved.emit(all);
      this.onClose();
      return;
    }

    if (queuedDtos.length > 0) {
      this.tasksSaved.emit(queuedDtos);
      this.onClose();
      return;
    }

    this.errorMessage.set('Ingresa el nombre de al menos una tarea para continuar.');
    this.nameInputRef()?.nativeElement?.focus();
  }

  protected getStatusLabel(status: ProjectTaskStatus): string {
    switch (status) {
      case 'pending':
        return 'Pendiente';
      case 'in_progress':
        return 'En curso';
      case 'completed':
        return 'Completada';
    }
  }

  protected getPriorityLabel(priority?: ProjectTaskPriority): string {
    switch (priority) {
      case 'high':
        return 'Alta';
      case 'low':
        return 'Baja';
      default:
        return 'Media';
    }
  }

  private buildCurrentDto(): CreateProjectTaskDto | null {
    const trimmedName = this.taskName().trim();
    if (!trimmedName) {
      return null;
    }

    const selectedAreaId = this.areaValue();
    const resolvedAreaOption = this.areaOptions().find((opt) => opt.value === selectedAreaId);

    return {
      name: trimmedName,
      assignee: this.assignee(),
      dueDateIso: this.dueDateIso() || this.offsetDateIso(7),
      status: this.status(),
      priority: this.priority(),
      description: this.description().trim() || undefined,
      areaId: selectedAreaId !== '__general__' ? selectedAreaId : undefined,
      areaName:
        selectedAreaId !== '__general__' ? resolvedAreaOption?.label : undefined,
    };
  }

  private resetForm(): void {
    this.taskName.set('');
    // Se preselecciona el dueño del proyecto solo si existe en el directorio.
    this.assignee.set(UNASSIGNED);
    this.areaValue.set('__general__');
    this.dueDateIso.set(this.offsetDateIso(7));
    this.status.set('pending');
    this.priority.set('medium');
    this.description.set('');
    this.showNotes.set(false);
    this.draftTasks.set([]);
    this.errorMessage.set(null);
  }

  /** Refresca el directorio en cada apertura para reflejar altas y bajas recientes. */
  private loadDirectory(): void {
    this.directoryState.set('loading');
    this.directoryService.list().subscribe({
      next: (people) => {
        this.directory.set(people);
        this.directoryState.set('ready');
        const owner = this.project().owner?.trim().toLowerCase();
        const match = owner ? people.find((p) => p.name.toLowerCase() === owner) : undefined;
        if (match && this.assignee() === UNASSIGNED) {
          this.assignee.set(match.name);
        }
      },
      error: () => {
        this.directory.set([]);
        this.directoryState.set('error');
      },
    });
  }

  private offsetDateIso(days: number): string {
    const date = new Date();
    date.setDate(date.getDate() + days);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private formatShortDate(isoDate: string): string {
    const parts = isoDate.split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) {
      return isoDate;
    }
    const [, month, day] = parts;
    return `${String(day).padStart(2, '0')} ${SHORT_MONTHS[month - 1] ?? 'Mes'}`;
  }
}
