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
  untracked,
  viewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IconComponent } from '@shared/components/icon/icon.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import { AreasService } from '../../services/areas.service';
import {
  ProjectTeamDirectoryService,
  type TeamDirectoryPerson,
} from '../../services/project-team-directory.service';
import type {
  CreateProjectTaskDto,
  ProjectItem,
  ProjectTask,
  ProjectTaskPriority,
  ProjectTaskStatus,
} from '../../models/project.model';
import { DateFieldComponent } from '@shared/components/date-field/date-field.component';
import { SheetDragDirective } from '@shared/directives/sheet-drag.directive';
import { trackChanges } from '@shared/utils/unsaved-changes';
import { formatShortDueDate } from '../../utils/project-work.util';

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

/** Valor del select cuando la actividad queda sin responsable. */
const UNASSIGNED = '';

const TASK_SUGGESTIONS: readonly string[] = [
  'Inspección inicial de obra',
  'Validar planos de ejecución',
  'Control de materiales en sitio',
  'Acta de seguimiento semanal',
];

/** Prefijos del select: integrante del equipo o usuario de la empresa que aún no está en él. */
const MEMBER = 'member:';
const USER = 'user:';

@Component({
  selector: 'sg-project-tasks-drawer',
  standalone: true,
  imports: [SheetDragDirective, DateFieldComponent, CommonModule, FormsModule, IconComponent, SelectComponent],
  templateUrl: './project-tasks-drawer.component.html',
  styleUrl: './project-tasks-drawer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectTasksDrawerComponent {
  private readonly areasService = inject(AreasService);
  private readonly directoryService = inject(ProjectTeamDirectoryService);

  /** Personas activas de la empresa: completan al equipo en la lista de responsables. */
  protected readonly directory = signal<readonly TeamDirectoryPerson[]>([]);
  protected readonly directoryState = signal<DirectoryState>('idle');

  readonly isOpen = input<boolean>(false);
  readonly project = input.required<ProjectItem>();
  /** Actividad que se edita; `null` = crear. */
  readonly task = input<ProjectTask | null>(null);
  /** Guardando en el servidor. */
  readonly saving = input(false);
  readonly saveError = input<string | null>(null);

  readonly closeDrawer = output<void>();
  readonly tasksSaved = output<readonly CreateProjectTaskDto[]>();
  readonly taskEdited = output<{ readonly id: string; readonly task: CreateProjectTaskDto }>();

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

  protected readonly isEditing = computed(() => this.task() !== null);

  /** Primero el equipo del proyecto; después, el resto de la empresa. */
  protected readonly assigneeOptions = computed<readonly SelectOption[]>(() => {
    const team = this.project().team ?? [];
    const task = this.task();
    const options: SelectOption[] = [{ value: UNASSIGNED, label: 'Sin asignar' }];
    for (const member of team) options.push({ value: MEMBER + member.id, label: `${member.name} · ${member.role}` });
    if (task?.memberId && !team.some((m) => m.id === task.memberId)) {
      options.push({ value: MEMBER + task.memberId, label: `${task.assignee} (ya no está en el equipo)` });
    }
    for (const person of this.directory()) {
      if (team.some((m) => m.userId === person.id)) continue;
      options.push({ value: USER + person.id, label: `${person.name} (se sumará al equipo)` });
    }
    return options;
  });

  protected readonly assigneeHint = computed<string | undefined>(() => {
    switch (this.directoryState()) {
      case 'error':
        return 'No se pudo cargar al resto de la empresa. Puedes elegir a alguien del equipo.';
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
    if (this.saving()) return 'Guardando…';
    if (this.isEditing()) return 'Guardar cambios';
    const total = this.totalToCreateCount();
    if (total <= 1) {
      return 'Crear actividad';
    }
    return `Crear ${total} actividades`;
  });

  private readonly changes = trackChanges(() => [
    this.taskName(),
    this.assignee(),
    this.areaValue(),
    this.dueDateIso(),
    this.status(),
    this.priority(),
    this.description(),
    this.draftTasks(),
  ], () => this.isOpen());

  constructor() {
    effect(() => {
      if (this.isOpen()) {
        const task = this.task();
        untracked(() => {
          this.resetForm(task);
          this.changes.start();
        });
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
    if (!this.saving()) this.changes.leave(() => this.closeDrawer.emit());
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
      this.errorMessage.set('Escribe el nombre de la actividad antes de agregar otra a la lista.');
      this.nameInputRef()?.nativeElement?.focus();
      return;
    }

    const item: DraftTaskItem = {
      id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      dto,
      dueDateLabel: formatShortDueDate(dto.dueDateIso),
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

  /** Quien abre el drawer lo cierra cuando el servidor confirma; si falla, no se pierde nada. */
  protected onSubmit(): void {
    if (this.saving()) return;
    const editing = this.task();
    if (editing) {
      const task = this.buildCurrentDto();
      if (task) return this.taskEdited.emit({ id: editing.id, task });
    }
    const queuedDtos = this.draftTasks().map((d) => d.dto);
    const hasCurrentInput = this.taskName().trim().length > 0;

    if (hasCurrentInput) {
      const currentDto = this.buildCurrentDto();
      if (!currentDto) return;
      const all = [...queuedDtos, currentDto];
      this.tasksSaved.emit(all);
      return;
    }

    if (queuedDtos.length > 0) {
      this.tasksSaved.emit(queuedDtos);
      return;
    }

    this.errorMessage.set(
      editing ? 'El nombre de la actividad es obligatorio.' : 'Ingresa el nombre de al menos una actividad para continuar.',
    );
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
      ...this.selectedAssignee(),
      dueDateIso: this.dueDateIso() || this.offsetDateIso(7),
      status: this.status(),
      priority: this.priority(),
      description: this.description().trim() || undefined,
      areaId: selectedAreaId !== '__general__' ? selectedAreaId : undefined,
      areaName:
        selectedAreaId !== '__general__' ? resolvedAreaOption?.label : undefined,
    };
  }

  private selectedAssignee(): Pick<CreateProjectTaskDto, 'assignee' | 'memberId' | 'userId'> {
    const value = this.assignee();
    const id = value.slice(value.indexOf(':') + 1);
    if (value.startsWith(MEMBER)) {
      const member = this.project().team?.find((m) => m.id === id);
      return { assignee: member?.name ?? this.task()?.assignee ?? '', memberId: id };
    }
    if (value.startsWith(USER)) {
      return { assignee: this.directory().find((p) => p.id === id)?.name ?? '', userId: id };
    }
    return { assignee: '' };
  }

  private resetForm(task: ProjectTask | null): void {
    // En una actividad nueva se propone al dueño del proyecto si está en el equipo.
    const { owner, team = [] } = this.project();
    const memberId = task
      ? task.memberId
      : team.find((m) => m.name.toLowerCase() === owner?.trim().toLowerCase())?.id;
    this.taskName.set(task?.name ?? '');
    this.assignee.set(memberId ? MEMBER + memberId : UNASSIGNED);
    this.areaValue.set(task?.areaId ?? '__general__');
    this.dueDateIso.set(task?.dueDateIso ?? this.offsetDateIso(7));
    this.status.set(task?.status ?? 'pending');
    this.priority.set(task?.priority ?? 'medium');
    this.description.set(task?.description ?? '');
    this.showNotes.set(!!task?.description);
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
}
