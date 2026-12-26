import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  inject,
  signal,
  DestroyRef,
  effect,
} from '@angular/core';
import { CommonModule, DOCUMENT } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import type { Observable } from 'rxjs';

import { NotificationService } from '@core/notifications/services/notification.service';
import { Permission } from '@core/permissions/models/permission.model';
import { UserRole } from '@core/permissions/models/role.model';
import { PermissionService } from '@core/permissions/services/permission.service';
import { IconComponent } from '@shared/components/icon/icon.component';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import type {
  RecurrentFrequency,
  RecurrentTask,
  RecurrentTaskStatus,
} from '../../models/assignment.model';
import { RecurrentTasksApiService, type RecurrentTaskRow } from '../../services/recurrent-tasks-api.service';
import { RecurrentTaskModalComponent } from '../../components/recurrent-task-modal/recurrent-task-modal.component';
import { ButtonComponent } from '@shared/components/button/button.component';
import { SheetDragDirective } from '@shared/directives/sheet-drag.directive';
import {
  DropdownComponent,
  DropdownTriggerDirective,
} from '@shared/components/dropdown/dropdown.component';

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
/** Chips de estado de la vista móvil (reemplazan las tarjetas de resumen). */
const STATUS_CHIPS: readonly { readonly value: RecurrentStatusFilter; readonly label: string }[] = [
  { value: 'all', label: 'Todas' },
  { value: 'active', label: 'Activas' },
  { value: 'inactive', label: 'Inactivas' },
  { value: 'pending_config', label: 'Por configurar' },
];

@Component({
  selector: 'sg-recurrent-tasks-page',
  standalone: true,
  imports: [SkeletonComponent, SheetDragDirective, DropdownComponent, DropdownTriggerDirective, ButtonComponent, CommonModule, RouterLink, IconComponent, SelectComponent, RecurrentTaskModalComponent],
  templateUrl: './recurrent-tasks.page.html',
  styleUrl: './recurrent-tasks.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecurrentTasksPage {
  private readonly service = inject(RecurrentTasksApiService);
  private readonly router = inject(Router);
  private readonly permissions = inject(PermissionService);
  private readonly notifications = inject(NotificationService);

  readonly recurrentTasks = signal<readonly RecurrentTaskRow[]>([]);
  /** Hasta la primera respuesta; las recargas conservan lo que ya se ve. */
  protected readonly loading = signal(true);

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

  readonly canManage = computed(
    () =>
      this.permissions.hasAnyRole([UserRole.TENANT_ADMIN]) &&
      this.permissions.hasAllPermissions([Permission.ASSIGNMENT_MANAGE]),
  );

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

  readonly filteredTasks = computed<readonly RecurrentTaskRow[]>(() =>
    this.applyFilters(this.statusFilter()),
  );

  // --- Móvil: chips de estado y hoja de filtros ------------------------------
  readonly filtersOpen = signal(false);

  /** Conteo por estado con los demás filtros aplicados: anticipa el resultado. */
  readonly statusChips = computed(() => {
    const base = this.applyFilters('all');
    const count = (status: RecurrentStatusFilter) =>
      status === 'all' ? base.length : base.filter((t) => this.getTaskState(t) === status).length;
    return STATUS_CHIPS.map((chip) => ({ ...chip, count: count(chip.value) }));
  });

  /** Filtros de la hoja que están aplicados, como chips removibles. */
  readonly activeChips = computed<readonly { key: 'frequency' | 'project'; label: string }[]>(() => {
    const label = (options: readonly SelectOption[], value: string) =>
      (options.find((o) => o.value === value)?.label ?? value).replace(/^[^:]+:\s*/, '');
    const chips: { key: 'frequency' | 'project'; label: string }[] = [];
    if (this.frequencyFilter() !== 'all') {
      chips.push({ key: 'frequency', label: label(this.frequencyFilterOptions, this.frequencyFilter()) });
    }
    if (this.projectFilter() !== 'all') {
      chips.push({ key: 'project', label: label(this.projectFilterOptions(), this.projectFilter()) });
    }
    return chips;
  });

  readonly activeFilterCount = computed(() => this.activeChips().length);

  // Con la hoja de filtros abierta la página de fondo no se desplaza.
  private readonly lockBodyScroll = (() => {
    const body = inject(DOCUMENT).body;
    effect(() => {
      body.style.overflow = this.filtersOpen() ? 'hidden' : '';
    });
    inject(DestroyRef).onDestroy(() => (body.style.overflow = ''));
  })();

  private applyFilters(status: RecurrentStatusFilter): readonly RecurrentTaskRow[] {
    const query = this.normalize(this.searchTerm());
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
  }

  readonly filteredTemplates = computed<readonly RecurrentTaskRow[]>(() => {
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

  constructor() {
    if (this.canManage()) this.load();
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.taskPendingDelete()) {
      this.cancelDelete();
      return;
    }

    if (this.filtersOpen()) {
      this.closeFilters();
      return;
    }

    if (this.isTemplatesDrawerOpen() && !this.isTaskModalOpen()) {
      this.closeTemplatesDrawer();
    }
  }

  getTaskState(task: RecurrentTask): RecurrentTaskStatus {
    if (!(task as RecurrentTaskRow).configured) return 'pending_config';
    return task.isActive === false ? 'inactive' : 'active';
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

  getTodayAssignment(taskId: string): RecurrentTaskRow['todayAssignment'] {
    return this.recurrentTasks().find((task) => task.id === taskId)?.todayAssignment ?? null;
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

  selectStatusChip(status: RecurrentStatusFilter): void {
    this.statusFilter.set(status);
  }

  removeChip(key: 'frequency' | 'project'): void {
    if (key === 'frequency') this.frequencyFilter.set('all');
    else this.projectFilter.set('all');
  }

  openFilters(): void {
    this.filtersOpen.set(true);
  }

  closeFilters(): void {
    this.filtersOpen.set(false);
  }

  /** Limpia los filtros de la hoja; conserva la búsqueda y el estado. */
  clearSheetFilters(): void {
    this.frequencyFilter.set('all');
    this.projectFilter.set('all');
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
    this.run(this.service.setActive(task.id, task.isActive === false));
  }

  onDuplicateTask(task: RecurrentTask): void {
    if (!this.canManage()) return;
    this.run(this.service.duplicate(task.id), 'Copia creada en pausa.');
  }

  onGenerateExecution(task: RecurrentTask): void {
    if (!this.canManage()) return;
    this.service.generate(task.id).subscribe({
      next: (assignment) => void this.router.navigate(['/app/assignments', assignment.id]),
      error: (error: { userMessage?: string }) => this.fail(error),
    });
  }

  onSaved(): void {
    this.notifications.success('Tarea recurrente guardada.');
    this.load();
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
    this.taskPendingDelete.set(null);
    this.run(this.service.remove(target.id), 'Tarea recurrente eliminada.');
  }

  private load(): void {
    this.service.list().subscribe({
      next: (tasks) => {
        this.recurrentTasks.set(tasks);
        this.loading.set(false);
      },
      error: (error: { userMessage?: string }) => {
        this.loading.set(false);
        this.fail(error);
      },
    });
  }

  private run(action: Observable<unknown>, success?: string): void {
    action.subscribe({
      next: () => {
        if (success) this.notifications.success(success);
        this.load();
      },
      error: (error: { userMessage?: string }) => this.fail(error),
    });
  }

  private fail(error: { userMessage?: string }): void {
    this.notifications.error(error.userMessage ?? 'No se pudo completar la acción.');
  }

  private normalize(text: string): string {
    return (text || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }
}
