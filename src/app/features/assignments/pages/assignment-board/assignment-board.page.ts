import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, lastValueFrom, of, tap } from 'rxjs';

import { Outbox } from '@core/offline/outbox.service';
import { NotificationService } from '@core/notifications/services/notification.service';
import { PermissionService } from '@core/permissions/services/permission.service';
import { IconComponent } from '@shared/components/icon/icon.component';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';

import type { AssignmentFilters } from '../../models/assignment.model';
import {
  AssignmentsApiService,
  statusLabel,
  type Assignment,
} from '../../services/assignments-api.service';
import { PendingAssignmentsComponent } from '../../components/pending-assignments/pending-assignments.component';
import { withPendingWork } from '../../utils/pending-work.util';
import { PushNotificationsService } from '../../services/push-notifications.service';
import { ButtonComponent } from '@shared/components/button/button.component';
import { SheetDragDirective } from '@shared/directives/sheet-drag.directive';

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

/** Chips de estado de la vista móvil; «incumplimiento» filtra por la marca, no por estado. */
type StatusChipValue = 'all' | 'in_progress' | 'pending' | 'completed' | 'overdue' | 'non_compliant';
const STATUS_CHIPS: readonly { readonly value: StatusChipValue; readonly label: string }[] = [
  { value: 'all', label: 'Todas' },
  { value: 'in_progress', label: 'En curso' },
  { value: 'pending', label: 'Pendientes' },
  { value: 'overdue', label: 'Vencidas' },
  { value: 'completed', label: 'Completadas' },
  { value: 'non_compliant', label: 'Con incumplimiento' },
];

/** Filtros que van en la hoja inferior (móvil) y se muestran como chips removibles. */
type SheetFilterKey = 'projectId' | 'areaId' | 'subareaId' | 'collaboratorId' | 'period';
interface ActiveChip {
  readonly key: SheetFilterKey;
  readonly label: string;
}

/** Listado en vivo con métricas y filtros: la empresa ve todas y crea; el colaborador, las suyas. */
@Component({
  selector: 'sg-assignment-board',
  standalone: true,
  imports: [PendingAssignmentsComponent, SkeletonComponent, SheetDragDirective, ButtonComponent, RouterLink, IconComponent, SelectComponent],
  templateUrl: './assignment-board.page.html',
  styleUrl: '../assignments-list/assignments-list.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closeFilters()' },
})
export class AssignmentBoardPage {
  private readonly service = inject(AssignmentsApiService);
  private readonly notifications = inject(NotificationService);
  private readonly outbox = inject(Outbox);
  protected readonly push = inject(PushNotificationsService);

  protected readonly permissions = inject(PermissionService);
  protected readonly canCreate = this.permissions.hasBackendPermission('assignments:create');
  protected readonly statusLabel = statusLabel;
  private readonly loaded = signal<readonly Assignment[] | null>(null);
  /** Con lo que se hizo aquí y aún no se ha enviado. */
  protected readonly assignments = computed(
    () => this.loaded()?.map((a) => withPendingWork(a, this.outbox.items())) ?? null,
  );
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

  protected readonly filteredAssignments = computed(() =>
    this.applyFilters(this.all(), this.activeFilters()),
  );

  /** Hoja de filtros (móvil). */
  protected readonly filtersOpen = signal(false);

  /** Conteos por chip con los demás filtros aplicados, para que el número anticipe el resultado. */
  protected readonly statusChips = computed(() => {
    const base = this.applyFilters(this.all(), {
      ...this.activeFilters(),
      status: 'all',
      onlyNonCompliant: false,
    });
    const count = (value: StatusChipValue): number => {
      if (value === 'all') return base.length;
      if (value === 'non_compliant') return base.filter((a) => a.hasNonCompliance).length;
      if (value === 'overdue') return base.filter((a) => a.overdue).length;
      return base.filter((a) => !a.overdue && a.status === value).length;
    };
    return STATUS_CHIPS.map((chip) => ({ ...chip, count: count(chip.value) }));
  });

  protected readonly activeStatusChip = computed<StatusChipValue>(() => {
    const f = this.activeFilters();
    if (f.onlyNonCompliant) return 'non_compliant';
    return STATUS_CHIPS.some((c) => c.value === f.status) ? (f.status as StatusChipValue) : 'all';
  });

  protected readonly activeChips = computed<readonly ActiveChip[]>(() => {
    const f = this.activeFilters();
    const label = (options: readonly SelectOption[], value: string) =>
      (options.find((o) => o.value === value)?.label ?? value).replace(/^[^:]+:\s*/, '');
    const sources: readonly [SheetFilterKey, readonly SelectOption[]][] = [
      ['projectId', this.projectFilterOptions()],
      ['areaId', this.areaFilterOptions()],
      ['subareaId', this.subareaFilterOptions()],
      ['collaboratorId', this.collaboratorFilterOptions()],
      ['period', this.dateFilterOptions],
    ];
    return sources
      .filter(([key]) => f[key] !== 'all')
      .map(([key, options]) => ({ key, label: label(options, f[key]) }));
  });

  protected readonly activeFilterCount = computed(() => this.activeChips().length);

  private applyFilters(list: readonly Assignment[], f: AssignmentFilters): readonly Assignment[] {
    const term = f.search.trim().toLowerCase();
    const [from, to] = periodRange(f.period);
    const matches = (filter: string, value: string | null) => filter === 'all' || filter === value;

    return list.filter(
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
  }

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
    // Con la hoja abierta la página de fondo no se desplaza.
    const body = inject(DOCUMENT).body;
    effect(() => {
      body.style.overflow = this.filtersOpen() ? 'hidden' : '';
    });
    inject(DestroyRef).onDestroy(() => (body.style.overflow = ''));

    void this.load();
    this.outbox.whenDelivered(() => this.load());
    void this.push.refresh();
    this.service
      .changes()
      .pipe(takeUntilDestroyed())
      .subscribe((change) => {
        if (change.type === 'created' && !this.canCreate) {
          this.notifications.info('Tienes una nueva asignación');
        }
        if (!this.outbox.sending()) void this.load();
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

  protected selectStatusChip(value: StatusChipValue): void {
    this.activeFilters.update((f) => ({
      ...f,
      status: value === 'non_compliant' ? 'all' : value,
      onlyNonCompliant: value === 'non_compliant',
    }));
    this.page.set(1);
  }

  protected openFilters(): void {
    this.filtersOpen.set(true);
  }

  protected closeFilters(): void {
    this.filtersOpen.set(false);
  }

  /** Limpia los filtros de la hoja; conserva la búsqueda y el chip de estado. */
  protected clearSheetFilters(): void {
    this.activeFilters.update((f) => ({
      ...f,
      projectId: 'all',
      areaId: 'all',
      subareaId: 'all',
      collaboratorId: 'all',
      period: 'all',
    }));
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
    void this.push.enable();
  }

  private load(): Promise<unknown> {
    return lastValueFrom(
      this.service.list().pipe(
        tap((list) => this.loaded.set(list)),
        catchError(() => of(null)),
      ),
      { defaultValue: null },
    );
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
