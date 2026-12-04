import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { firstValueFrom, forkJoin } from 'rxjs';

import { NotificationService } from '@core/notifications/services/notification.service';
import { BadgeComponent } from '@shared/components/badge/badge.component';
import { ButtonComponent } from '@shared/components/button/button.component';
import { DataTableComponent, type DataColumn } from '@shared/components/data-table/data-table.component';
import { EmptyStateComponent } from '@shared/components/empty-state/empty-state.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import type { IconName } from '@shared/components/icon/icon-registry';
import { SegmentedComponent } from '@shared/components/segmented/segmented.component';
import { StatCardComponent, type StatTone } from '@shared/components/stat-card/stat-card.component';
import { TextFieldComponent } from '@shared/components/text-field/text-field.component';
import { isAppError } from '@shared/models/app-error.model';

import {
  formatStorageCapacity,
  type AssignableModule,
  type PlatformPlan,
} from '../../models/platform-plan.model';
import { PlansApi } from '../../services/plans-api';
import { PlanFormModalComponent } from './components/plan-form-modal/plan-form-modal.component';

type PlanStatusFilter = 'all' | 'active' | 'inactive';

interface PlanMetric {
  readonly label: string;
  readonly value: number;
  readonly icon: IconName;
  readonly tone: StatTone;
  readonly hint: string;
}

const SKELETON_ROWS = [0, 1, 2];

const PLAN_FILTERS: readonly { readonly value: PlanStatusFilter; readonly label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'active', label: 'Activos' },
  { value: 'inactive', label: 'Inactivos' },
];

const PLAN_COLUMNS: readonly DataColumn<PlatformPlan>[] = [
  { key: 'plan', header: 'Plan' },
  { key: 'status', header: 'Estado' },
  { key: 'users', header: 'Usuarios' },
  { key: 'projects', header: 'Proyectos' },
  { key: 'storage', header: 'Espacio' },
  { key: 'modules', header: 'Módulos' },
  { key: 'tenants', header: 'Empresas', align: 'center' },
  { key: 'actions', header: 'Acciones', align: 'right' },
];

/**
 * Administración comercial de planes de la plataforma.
 *
 * Lista los planes en tabla organizada, permite crear/editar capacidad y
 * módulos asignados, y exige confirmación explícita para desactivar un plan.
 */
@Component({
  selector: 'sg-plans-page',
  imports: [
    BadgeComponent,
    ButtonComponent,
    DataTableComponent,
    EmptyStateComponent,
    IconComponent,
    PlanFormModalComponent,
    ReactiveFormsModule,
    SegmentedComponent,
    StatCardComponent,
    TextFieldComponent,
  ],
  templateUrl: './plans.page.html',
  styleUrl: './plans.page.scss',
  host: {
    '(document:keydown.escape)': 'closeDeactivateModal()',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlansPage {
  private readonly api = inject(PlansApi);
  private readonly notifications = inject(NotificationService);

  protected readonly filters = PLAN_FILTERS;
  protected readonly columns = PLAN_COLUMNS;
  protected readonly skeletonRows = SKELETON_ROWS;
  protected readonly trackPlan = (plan: PlatformPlan): string => plan.id;

  protected readonly plans = signal<readonly PlatformPlan[]>([]);
  protected readonly assignableModules = signal<readonly AssignableModule[]>([]);
  protected readonly loading = signal(true);
  protected readonly formModalOpen = signal(false);
  protected readonly editingPlan = signal<PlatformPlan | null>(null);
  protected readonly confirmDeactivatePlan = signal<PlatformPlan | null>(null);
  protected readonly togglingPlanId = signal<string | null>(null);

  protected readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly filterControl = new FormControl<PlanStatusFilter>('all', { nonNullable: true });

  private readonly searchTerm = toSignal(this.searchControl.valueChanges, {
    initialValue: this.searchControl.value,
  });
  private readonly filterValue = toSignal(this.filterControl.valueChanges, {
    initialValue: this.filterControl.value,
  });

  protected readonly statusFilter = computed<PlanStatusFilter>(() => {
    const value = this.filterValue();
    return value === 'active' || value === 'inactive' ? value : 'all';
  });

  protected readonly metrics = computed<readonly PlanMetric[]>(() => {
    const all = this.plans();
    const active = all.filter((plan) => plan.isActive).length;
    const inactive = all.length - active;
    const assignedTenants = all.reduce((acc, plan) => acc + plan.tenantsCount, 0);

    return [
      {
        label: 'Planes',
        value: all.length,
        icon: 'credit-card',
        tone: 'primary',
        hint: 'Total configurados',
      },
      {
        label: 'Activos',
        value: active,
        icon: 'check-circle',
        tone: 'success',
        hint: 'Disponibles para alta',
      },
      {
        label: 'Inactivos',
        value: inactive,
        icon: 'lock',
        tone: 'neutral',
        hint: 'Pausados comercialmente',
      },
      {
        label: 'Empresas asignadas',
        value: assignedTenants,
        icon: 'building',
        tone: 'info',
        hint: 'Suscripciones vigentes',
      },
    ];
  });

  protected readonly filteredPlans = computed<readonly PlatformPlan[]>(() => {
    const term = this.searchTerm().trim().toLowerCase();
    const status = this.statusFilter();

    return this.plans().filter((plan) => {
      if (status === 'active' && !plan.isActive) {
        return false;
      }

      if (status === 'inactive' && plan.isActive) {
        return false;
      }

      if (term.length === 0) {
        return true;
      }

      return plan.name.toLowerCase().includes(term) || plan.code.toLowerCase().includes(term);
    });
  });

  protected readonly hasResults = computed(() => this.filteredPlans().length > 0);
  protected readonly hasFilters = computed(
    () => this.searchTerm().trim().length > 0 || this.statusFilter() !== 'all',
  );

  constructor() {
    void this.load();
  }

  protected clearFilters(): void {
    this.searchControl.setValue('');
    this.filterControl.setValue('all');
  }

  protected storageLabel(plan: PlatformPlan): string {
    return formatStorageCapacity(plan.storageLimitBytes);
  }

  protected openCreateModal(): void {
    this.editingPlan.set(null);
    this.formModalOpen.set(true);
  }

  protected openEditModal(plan: PlatformPlan): void {
    this.editingPlan.set(plan);
    this.formModalOpen.set(true);
  }

  protected closeFormModal(): void {
    this.formModalOpen.set(false);
    this.editingPlan.set(null);
  }

  protected onPlanSaved(saved: PlatformPlan): void {
    this.plans.update((current) => {
      const exists = current.some((item) => item.id === saved.id);
      const next = exists
        ? current.map((item) => (item.id === saved.id ? saved : item))
        : [...current, saved];

      return [...next].sort((a, b) => a.name.localeCompare(b.name));
    });

    this.closeFormModal();
  }

  protected openDeactivateModal(plan: PlatformPlan): void {
    if (this.togglingPlanId()) {
      return;
    }

    this.confirmDeactivatePlan.set(plan);
  }

  protected closeDeactivateModal(): void {
    if (this.togglingPlanId() || !this.confirmDeactivatePlan()) {
      return;
    }

    this.confirmDeactivatePlan.set(null);
  }

  protected async confirmDeactivate(): Promise<void> {
    const plan = this.confirmDeactivatePlan();
    if (!plan || plan.tenantsCount > 0 || this.togglingPlanId()) {
      return;
    }

    this.togglingPlanId.set(plan.id);

    try {
      const updated = await firstValueFrom(this.api.deactivate(plan.id));
      this.replacePlan(updated);
      this.confirmDeactivatePlan.set(null);
      this.notifications.success('Plan desactivado.');
    } catch (error) {
      if (!isAppError(error)) {
        this.notifications.error(
          error instanceof Error ? error.message : 'No pudimos desactivar el plan.',
        );
      }
    } finally {
      this.togglingPlanId.set(null);
    }
  }

  protected async activatePlan(plan: PlatformPlan): Promise<void> {
    if (this.togglingPlanId()) {
      return;
    }

    this.togglingPlanId.set(plan.id);

    try {
      const updated = await firstValueFrom(this.api.activate(plan.id));
      this.replacePlan(updated);
      this.notifications.success('Plan activado.');
    } catch (error) {
      if (!isAppError(error)) {
        this.notifications.error(
          error instanceof Error ? error.message : 'No pudimos activar el plan.',
        );
      }
    } finally {
      this.togglingPlanId.set(null);
    }
  }

  private replacePlan(updated: PlatformPlan): void {
    this.plans.update((current) => current.map((item) => (item.id === updated.id ? updated : item)));
  }

  private async load(): Promise<void> {
    this.loading.set(true);

    try {
      const { plans, modules } = await firstValueFrom(
        forkJoin({
          plans: this.api.list(),
          modules: this.api.listAssignableModules(),
        }),
      );
      this.plans.set(plans);
      this.assignableModules.set(modules);
    } catch {
      this.plans.set([]);
    } finally {
      this.loading.set(false);
    }
  }
}
