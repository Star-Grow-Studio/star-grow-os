import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  inject,
  signal,
  type Signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';

import { IconComponent } from '@shared/components/icon/icon.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import { AssignmentsService } from '../../services/assignments.service';
import type {
  AssignmentItem,
  RecurrentFrequency,
  RecurrentTask,
  RecurrentTaskStatus,
} from '../../models/assignment.model';
import { RecurrentTaskModalComponent } from '../../components/recurrent-task-modal/recurrent-task-modal.component';

interface WeekdayChip {
  readonly index: number;
  readonly letter: string;
  readonly label: string;
}

const WEEKDAY_CHIPS: readonly WeekdayChip[] = [
  { index: 1, letter: 'L', label: 'Lunes' },
  { index: 2, letter: 'M', label: 'Martes' },
  { index: 3, letter: 'X', label: 'Miércoles' },
  { index: 4, letter: 'J', label: 'Jueves' },
  { index: 5, letter: 'V', label: 'Viernes' },
  { index: 6, letter: 'S', label: 'Sábado' },
  { index: 0, letter: 'D', label: 'Domingo' },
];

export type RecurrentStatusFilter = 'all' | RecurrentTaskStatus;
export type RecurrentFrequencyFilter = 'all' | RecurrentFrequency;

/**
 * Vista independiente para la gestión de Tareas Recurrentes y Plantillas.
 *
 * Exclusiva del rol Asignador (`TENANT_ADMIN` + `assignment:manage`).
 * Centraliza la creación, edición, activación/pausa, administración de plantillas
 * y generación de ejecuciones diarias sin mezclarse con Asignaciones de Cartera.
 */
@Component({
  selector: 'sg-recurrent-tasks-page',
  standalone: true,
  imports: [CommonModule, RouterLink, IconComponent, SelectComponent, RecurrentTaskModalComponent],
  templateUrl: './recurrent-tasks.page.html',
  styleUrl: './recurrent-tasks.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecurrentTasksPage {
  private readonly assignmentsService: AssignmentsService;
  private readonly router: Router;

  readonly recurrentTasks: Signal<readonly RecurrentTask[]>;
  readonly assignments: Signal<readonly AssignmentItem[]>;

  // Filtros reactivos
  readonly searchTerm = signal('');
  readonly statusFilter = signal<RecurrentStatusFilter>('all');
  readonly frequencyFilter = signal<RecurrentFrequencyFilter>('all');
  readonly projectFilter = signal<string>('all');

  // Modales y drawer de plantillas
  readonly isTaskModalOpen = signal(false);
  readonly editingTask = signal<RecurrentTask | null>(null);
  readonly prefillTemplate = signal<RecurrentTask | null>(null);

  readonly isTemplatesDrawerOpen = signal(false);
  readonly templatesSearchTerm = signal('');
  readonly templatesFilter = signal<'all' | 'ready' | 'pending'>('all');

  readonly taskPendingDelete = signal<RecurrentTask | null>(null);

  readonly weekdayChips = WEEKDAY_CHIPS;

  readonly canManage = computed(() => this.assignmentsService.canManageRecurrentTasks());

  readonly statusFilterOptions: readonly SelectOption[] = [
    { value: 'all', label: 'Estado: Todos' },
    { value: 'active', label: 'Activas' },
    { value: 'inactive', label: 'Inactivas' },
    { value: 'pending_config', label: 'Pendiente config.' },
  ];

  readonly frequencyFilterOptions: readonly SelectOption[] = [
    { value: 'all', label: 'Frecuencia: Todas' },
    { value: 'daily', label: 'Diaria' },
    { value: 'weekly', label: 'Semanal' },
    { value: 'monthly', label: 'Mensual' },
  ];

  readonly projectFilterOptions = computed<readonly SelectOption[]>(() => {
    const unique = new Map<string, string>();
    for (const task of this.recurrentTasks()) {
      if (task.projectId && task.projectName) {
        unique.set(task.projectId, task.projectName);
      }
    }

    return [
      { value: 'all', label: 'Proyecto: Todos' },
      ...Array.from(unique.entries()).map(([value, label]) => ({ value, label })),
    ];
  });

  // Resumen funcional
  readonly summary = computed(() => {
    const tasks = this.recurrentTasks();
    let active = 0;
    let inactive = 0;
    let pendingConfig = 0;
    let generatedToday = 0;

    for (const task of tasks) {
      const state = this.getTaskState(task);
      if (state === 'active') {
        active++;
        if (this.getTodayAssignment(task.id)) {
          generatedToday++;
        }
      } else if (state === 'inactive') {
        inactive++;
      } else {
        pendingConfig++;
      }
    }

    return {
      total: tasks.length,
      active,
      inactive,
      pendingConfig,
      generatedToday,
    };
  });

  readonly hasActiveFilters = computed(
    () =>
      this.searchTerm().trim() !== '' ||
      this.statusFilter() !== 'all' ||
      this.frequencyFilter() !== 'all' ||
      this.projectFilter() !== 'all',
  );

  readonly filteredTasks = computed<readonly RecurrentTask[]>(() => {
    const query = this.normalize(this.searchTerm());
    const status = this.statusFilter();
    const frequency = this.frequencyFilter();
    const project = this.projectFilter();

    return this.recurrentTasks().filter((task) => {
      if (status !== 'all' && this.getTaskState(task) !== status) {
        return false;
      }

      if (frequency !== 'all' && task.periodicity.frequency !== frequency) {
        return false;
      }

      if (project !== 'all' && task.projectId !== project) {
        return false;
      }

      if (query) {
        const haystack = this.normalize(
          `${task.title} ${task.description} ${task.projectName} ${task.areaName} ${task.defaultEmployeeName}`,
        );
        if (!haystack.includes(query)) {
          return false;
        }
      }

      return true;
    });
  });

  readonly filteredTemplates = computed<readonly RecurrentTask[]>(() => {
    const query = this.normalize(this.templatesSearchTerm());
    const filter = this.templatesFilter();

    return this.recurrentTasks().filter((task) => {
      const state = this.getTaskState(task);
      if (filter === 'ready' && state === 'pending_config') {
        return false;
      }
      if (filter === 'pending' && state !== 'pending_config') {
        return false;
      }

      if (query) {
        const haystack = this.normalize(
          `${task.title} ${task.description} ${task.projectName} ${task.areaName}`,
        );
        if (!haystack.includes(query)) {
          return false;
        }
      }

      return true;
    });
  });

  constructor(service?: AssignmentsService, router?: Router) {
    this.assignmentsService = service ?? inject(AssignmentsService);
    this.router = router ?? inject(Router);
    this.recurrentTasks = this.assignmentsService.recurrentTasks;
    this.assignments = this.assignmentsService.assignments;
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.taskPendingDelete()) {
      this.cancelDelete();
      return;
    }

    if (this.isTemplatesDrawerOpen() && !this.isTaskModalOpen()) {
      this.closeTemplatesDrawer();
    }
  }

  getTaskState(task: RecurrentTask): RecurrentTaskStatus {
    return this.assignmentsService.getRecurrentTaskState(task);
  }

  getStateLabel(state: RecurrentTaskStatus): string {
    switch (state) {
      case 'active':
        return 'Activa';
      case 'inactive':
        return 'Inactiva';
      case 'pending_config':
        return 'Por configurar';
    }
  }

  getTodayAssignment(taskId: string): AssignmentItem | undefined {
    // Reevaluamos cuando cambia la colección de asignaciones
    this.assignments();
    return this.assignmentsService.getTodayAssignmentForTask(taskId);
  }

  getInitials(name: string): string {
    const parts = (name || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '--';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }

  onSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    this.searchTerm.set(target?.value ?? '');
  }

  onTemplatesSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    this.templatesSearchTerm.set(target?.value ?? '');
  }

  toggleSummaryStatusFilter(target: RecurrentTaskStatus): void {
    this.statusFilter.update((curr) => (curr === target ? 'all' : target));
  }

  resetFilters(): void {
    this.searchTerm.set('');
    this.statusFilter.set('all');
    this.frequencyFilter.set('all');
    this.projectFilter.set('all');
  }

  openCreateModal(): void {
    if (!this.canManage()) return;
    this.editingTask.set(null);
    this.prefillTemplate.set(null);
    this.isTaskModalOpen.set(true);
  }

  openEditModal(task: RecurrentTask): void {
    if (!this.canManage()) return;
    this.prefillTemplate.set(null);
    this.editingTask.set(task);
    this.isTaskModalOpen.set(true);
  }

  openFromTemplate(template: RecurrentTask): void {
    if (!this.canManage()) return;
    this.editingTask.set(null);
    this.prefillTemplate.set(template);
    this.isTemplatesDrawerOpen.set(false);
    this.isTaskModalOpen.set(true);
  }

  closeTaskModal(): void {
    this.isTaskModalOpen.set(false);
    this.editingTask.set(null);
    this.prefillTemplate.set(null);
  }

  openTemplatesDrawer(): void {
    if (!this.canManage()) return;
    this.isTemplatesDrawerOpen.set(true);
  }

  closeTemplatesDrawer(): void {
    this.isTemplatesDrawerOpen.set(false);
  }

  onToggleTaskStatus(task: RecurrentTask): void {
    if (!this.canManage()) return;
    this.assignmentsService.toggleRecurrentTaskActive(task.id);
  }

  onDuplicateTask(task: RecurrentTask): void {
    if (!this.canManage()) return;
    this.assignmentsService.duplicateRecurrentTask(task.id);
  }

  onGenerateExecution(task: RecurrentTask): void {
    if (!this.canManage()) return;
    const execution = this.assignmentsService.generateAssignmentsFromRecurrentTask(task.id);
    if (execution) {
      void this.router.navigate(['/app/assignments', execution.id]);
    }
  }

  requestDelete(task: RecurrentTask): void {
    if (!this.canManage()) return;
    this.taskPendingDelete.set(task);
  }

  cancelDelete(): void {
    this.taskPendingDelete.set(null);
  }

  confirmDelete(): void {
    const target = this.taskPendingDelete();
    if (!target || !this.canManage()) return;
    this.assignmentsService.deleteRecurrentTask(target.id);
    this.taskPendingDelete.set(null);
  }

  private normalize(text: string): string {
    return (text || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }
}
