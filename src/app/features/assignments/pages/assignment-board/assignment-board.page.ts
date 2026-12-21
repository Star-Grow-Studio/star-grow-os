import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import { NotificationService } from '@core/notifications/services/notification.service';
import { PermissionService } from '@core/permissions/services/permission.service';
import { IconComponent } from '@shared/components/icon/icon.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';

import type { AssignmentFilters } from '../../models/assignment.model';
import {
  AssignmentsApiService,
  statusLabel,
  type Assignment,
} from '../../services/assignments-api.service';
import { PushNotificationsService } from '../../services/push-notifications.service';
import { ButtonComponent } from '@shared/components/button/button.component';

const NO_FILTERS: AssignmentFilters = {
  search: '',
  projectId: 'all',
  areaId: 'all',
  subareaId: 'all',
  collaboratorId: 'all',
  status: 'all',
  period: 'all',
  onlyNonCompliant: false,
};

const PAGE_SIZE = 6;

/** Listado en vivo con métricas y filtros: la empresa ve todas y crea; el colaborador, las suyas. */
@Component({
  selector: 'sg-assignment-board',
  standalone: true,
  imports: [ButtonComponent, RouterLink, IconComponent, SelectComponent],
  templateUrl: './assignment-board.page.html',
  styleUrl: '../assignments-list/assignments-list.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AssignmentBoardPage {
  private readonly service = inject(AssignmentsApiService);
  private readonly notifications = inject(NotificationService);
  protected readonly push = inject(PushNotificationsService);

  protected readonly canCreate = inject(PermissionService).hasBackendPermission('assignments:create');
  protected readonly statusLabel = statusLabel;
  protected readonly assignments = signal<readonly Assignment[] | null>(null);
  protected readonly activeFilters = signal<AssignmentFilters>(NO_FILTERS);
  private readonly page = signal(1);

  private readonly all = computed(() => this.assignments() ?? []);

  protected readonly kpis = computed(() => {
    const all = this.all();
    const total = all.length;
    const count = (matches: (a: Assignment) => boolean) => all.filter(matches).length;
    const inProgress = count((a) => a.status === 'in_progress');
    const completed = count((a) => a.status === 'completed');
    const pending = count((a) => a.status === 'pending');
    const percentage = (value: number) => (total ? Math.round((value / total) * 100) : 0);
    return {
      total,
      projectsCount: new Set(all.map((a) => a.projectId)).size,
      inProgress,
      inProgressPercentage: percentage(inProgress),
      completed,
      completedPercentage: percentage(completed),
      pending,
      requiringAttentionCount: pending,
      withNonCompliance: count((a) => a.hasNonCompliance),
    };
  });

  protected readonly filteredAssignments = computed(() => {
    const f = this.activeFilters();
    const term = f.search.trim().toLowerCase();
    const [from, to] = periodRange(f.period);
    const matches = (filter: string, value: string | null) => filter === 'all' || filter === value;

    return this.all().filter(
      (a) =>
        (!f.onlyNonCompliant || a.hasNonCompliance) &&
        (!term || `${a.title} ${a.code} ${a.projectName} ${a.assigneeName}`.toLowerCase().includes(term)) &&
        matches(f.projectId, a.projectId) &&
        matches(f.areaId, a.areaId) &&
        matches(f.subareaId, a.subareaId) &&
        matches(f.collaboratorId, a.assigneeId) &&
        (f.status === 'all' || (f.status === 'overdue' ? a.overdue : !a.overdue && a.status === f.status)) &&
        a.dueDate >= from &&
        a.dueDate <= to,
    );
  });

  protected readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredAssignments().length / PAGE_SIZE)),
  );
  protected readonly currentPage = computed(() => Math.min(this.page(), this.totalPages()));
  protected readonly paginatedAssignments = computed(() => {
    const start = (this.currentPage() - 1) * PAGE_SIZE;
    return this.filteredAssignments().slice(start, start + PAGE_SIZE);
  });
  protected readonly paginationSummary = computed(() => {
    const total = this.filteredAssignments().length;
    const start = (this.currentPage() - 1) * PAGE_SIZE + 1;
    return `Mostrando ${start}–${Math.min(start + PAGE_SIZE - 1, total)} de ${total} asignaciones`;
  });

  protected readonly projectFilterOptions = computed(() =>
    options('Proyecto: Todos', this.all(), (a) => [a.projectId, a.projectName]),
  );
  protected readonly areaFilterOptions = computed(() => {
    const { projectId } = this.activeFilters();
    const list = this.all().filter((a) => projectId === 'all' || a.projectId === projectId);
    return options('Área: Todas', list, (a) => [a.areaId, a.areaName]);
  });
  protected readonly subareaFilterOptions = computed(() => {
    const { areaId } = this.activeFilters();
    const list = this.all().filter((a) => areaId === 'all' || a.areaId === areaId);
    return options('Subárea: Todas', list, (a) => [a.subareaId, a.subareaName]);
  });
  protected readonly collaboratorFilterOptions = computed(() =>
    options('Responsable: Todos', this.all(), (a) => [a.assigneeId, a.assigneeName]),
  );

  protected readonly statusFilterOptions: readonly SelectOption[] = [
    { value: 'all', label: 'Estado: Todos' },
    { value: 'in_progress', label: 'En curso' },
    { value: 'completed', label: 'Completada' },
    { value: 'pending', label: 'Pendiente' },
    { value: 'stand_by', label: 'En espera' },
    { value: 'overdue', label: 'Vencida' },
    { value: 'cancelled', label: 'Cancelada' },
  ];

  protected readonly dateFilterOptions: readonly SelectOption[] = [
    { value: 'all', label: 'Fecha: Todas' },
    { value: 'Este mes', label: 'Fecha: Este mes' },
    { value: 'Esta semana', label: 'Fecha: Esta semana' },
    { value: 'Hoy', label: 'Fecha: Hoy' },
  ];

  protected readonly hasActiveFilters = computed(() => {
    const filters = this.activeFilters();
    return (Object.keys(NO_FILTERS) as (keyof AssignmentFilters)[]).some((k) => filters[k] !== NO_FILTERS[k]);
  });

  constructor() {
    this.load();
    void this.push.refresh();
    this.service
      .changes()
      .pipe(takeUntilDestroyed())
      .subscribe((change) => {
        if (change.type === 'created' && !this.canCreate) {
          this.notifications.info('Tienes una nueva asignación');
        }
        this.load();
      });
  }

  protected onSearch(event: Event): void {
    this.onFilterChange('search', (event.target as HTMLInputElement).value);
  }

  protected onFilterChange(key: keyof AssignmentFilters, value: string): void {
    this.activeFilters.update((filters) => ({
      ...filters,
      [key]: value,
      // Cambiar de proyecto o área invalida lo que depende de ellos.
      ...(key === 'projectId' ? { areaId: 'all', subareaId: 'all' } : {}),
      ...(key === 'areaId' ? { subareaId: 'all' } : {}),
    }));
    this.page.set(1);
  }

  protected onToggleNonComplianceFilter(): void {
    this.activeFilters.update((f) => ({ ...f, onlyNonCompliant: !f.onlyNonCompliant }));
    this.page.set(1);
  }

  protected resetAllFilters(): void {
    this.activeFilters.set(NO_FILTERS);
    this.page.set(1);
  }

  protected goToPage(page: number): void {
    this.page.set(page);
  }

  protected duration(minutes: number | null): string {
    if (!minutes) return '—';
    return minutes < 60 ? `${minutes}m` : `${+(minutes / 60).toFixed(1)}h`;
  }

  protected enablePush(): void {
    this.push.enable().catch(() => this.notifications.error('No se pudieron activar las notificaciones'));
  }

  private load(): void {
    this.service.list().subscribe((list) => this.assignments.set(list));
  }
}

/** Opciones de un filtro a partir de lo que hay en el listado. */
function options(
  all: string,
  list: readonly Assignment[],
  pick: (a: Assignment) => readonly [string | null, string | null],
): readonly SelectOption[] {
  const found = new Map<string, string>();
  for (const item of list) {
    const [value, label] = pick(item);
    if (value && label) found.set(value, label);
  }
  return [{ value: 'all', label: all }, ...[...found].map(([value, label]) => ({ value, label }))];
}

/** Rango de fechas límite (`YYYY-MM-DD`) que cubre el periodo. */
function periodRange(period: string): readonly [string, string] {
  const iso = (d: Date) =>
    new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
  const now = new Date();
  const [y, m, d] = [now.getFullYear(), now.getMonth(), now.getDate()];
  const monday = d - ((now.getDay() + 6) % 7);

  if (period === 'Hoy') return [iso(now), iso(now)];
  if (period === 'Esta semana') return [iso(new Date(y, m, monday)), iso(new Date(y, m, monday + 6))];
  if (period === 'Este mes') return [iso(new Date(y, m, 1)), iso(new Date(y, m + 1, 0))];
  return ['0000-01-01', '9999-12-31'];
}
