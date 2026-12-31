import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { firstValueFrom, forkJoin } from 'rxjs';

import { NotificationService } from '@core/notifications/services/notification.service';
import { BadgeComponent } from '@shared/components/badge/badge.component';
import { ButtonComponent } from '@shared/components/button/button.component';
import { CheckboxComponent } from '@shared/components/checkbox/checkbox.component';
import { DataTableComponent, type DataColumn } from '@shared/components/data-table/data-table.component';
import { EmptyStateComponent } from '@shared/components/empty-state/empty-state.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import type { IconName } from '@shared/components/icon/icon-registry';
import { SegmentedComponent } from '@shared/components/segmented/segmented.component';
import { StatCardComponent, type StatTone } from '@shared/components/stat-card/stat-card.component';
import { SwitchComponent } from '@shared/components/switch/switch.component';
import { TextFieldComponent } from '@shared/components/text-field/text-field.component';
import { isAppError } from '@shared/models/app-error.model';

import type { PlatformModuleCatalogItem } from '../../models/platform-module.model';
import type { PlatformPlan } from '../../models/platform-plan.model';
import { ModulesApi } from '../../services/modules-api';
import { PlansApi } from '../../services/plans-api';
import { trackChanges } from '@shared/utils/unsaved-changes';

type ModuleFilter = 'all' | 'assignable' | 'core';

interface ModuleMetric {
  readonly label: string;
  readonly value: number;
  readonly icon: IconName;
  readonly tone: StatTone;
  readonly hint: string;
}

const SKELETON_ROWS = [0, 1, 2, 3];

const MODULE_FILTERS: readonly { readonly value: ModuleFilter; readonly label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'assignable', label: 'Contratables' },
  { value: 'core', label: 'Núcleo' },
];

const MODULE_COLUMNS: readonly DataColumn<PlatformModuleCatalogItem>[] = [
  { key: 'module', header: 'Módulo' },
  { key: 'type', header: 'Tipo' },
  { key: 'permissions', header: 'Permisos', align: 'center' },
  { key: 'plans', header: 'Planes incluidos' },
  { key: 'actions', header: 'Acciones', align: 'right' },
];

function sortedIds(ids: readonly string[]): readonly string[] {
  return [...ids].sort((a, b) => a.localeCompare(b));
}

/**
 * Catálogo real de módulos de Star Grow OS y matriz de disponibilidad por plan.
 *
 * Permite inspeccionar los permisos definidos en código y gestionar de forma
 * atómica en qué planes comerciales está incluido cada módulo contratable.
 */
@Component({
  selector: 'sg-features-page',
  imports: [
    BadgeComponent,
    ButtonComponent,
    CheckboxComponent,
    DataTableComponent,
    EmptyStateComponent,
    FormsModule,
    IconComponent,
    ReactiveFormsModule,
    SegmentedComponent,
    StatCardComponent,
    SwitchComponent,
    TextFieldComponent,
  ],
  templateUrl: './features.page.html',
  styleUrl: './features.page.scss',
  host: {
    '(document:keydown.escape)': 'closeModals()',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FeaturesPage {
  private readonly modulesApi = inject(ModulesApi);
  private readonly plansApi = inject(PlansApi);
  private readonly notifications = inject(NotificationService);

  protected readonly filters = MODULE_FILTERS;
  protected readonly columns = MODULE_COLUMNS;
  protected readonly skeletonRows = SKELETON_ROWS;
  protected readonly trackModule = (item: PlatformModuleCatalogItem): string => item.code;

  protected readonly catalog = signal<readonly PlatformModuleCatalogItem[]>([]);
  protected readonly plans = signal<readonly PlatformPlan[]>([]);
  protected readonly loading = signal(true);

  protected readonly editingModule = signal<PlatformModuleCatalogItem | null>(null);
  protected readonly selectedPlanIds = signal<readonly string[]>([]);
  protected readonly savingPlans = signal(false);
  protected readonly permissionsModule = signal<PlatformModuleCatalogItem | null>(null);

  protected readonly confirmRemovalControl = new FormControl(false, { nonNullable: true });
  protected readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly filterControl = new FormControl<ModuleFilter>('all', { nonNullable: true });

  private readonly confirmRemoval = toSignal(this.confirmRemovalControl.valueChanges, {
    initialValue: this.confirmRemovalControl.value,
  });
  private readonly searchTerm = toSignal(this.searchControl.valueChanges, {
    initialValue: this.searchControl.value,
  });
  private readonly filterValue = toSignal(this.filterControl.valueChanges, {
    initialValue: this.filterControl.value,
  });

  protected readonly typeFilter = computed<ModuleFilter>(() => {
    const value = this.filterValue();
    return value === 'assignable' || value === 'core' ? value : 'all';
  });

  protected readonly metrics = computed<readonly ModuleMetric[]>(() => {
    const items = this.catalog();
    const assignableCount = items.filter((item) => item.assignable).length;
    const coreCount = items.length - assignableCount;
    const totalPermissions = items.reduce((acc, item) => acc + item.permissions.length, 0);

    return [
      {
        label: 'Módulos',
        value: items.length,
        icon: 'layers',
        tone: 'primary',
        hint: 'Sincronizados del catálogo',
      },
      {
        label: 'Contratables',
        value: assignableCount,
        icon: 'check-circle',
        tone: 'success',
        hint: 'Asignables por plan',
      },
      {
        label: 'Núcleo y plataforma',
        value: coreCount,
        icon: 'shield',
        tone: 'neutral',
        hint: 'Siempre activos según rol',
      },
      {
        label: 'Permisos activos',
        value: totalPermissions,
        icon: 'lock',
        tone: 'info',
        hint: 'Políticas de acceso en código',
      },
    ];
  });

  protected readonly filteredCatalog = computed<readonly PlatformModuleCatalogItem[]>(() => {
    const term = this.searchTerm().trim().toLowerCase();
    const filter = this.typeFilter();

    return this.catalog().filter((item) => {
      if (filter === 'assignable' && !item.assignable) {
        return false;
      }

      if (filter === 'core' && item.assignable) {
        return false;
      }

      if (term.length === 0) {
        return true;
      }

      return (
        item.name.toLowerCase().includes(term) ||
        item.code.toLowerCase().includes(term) ||
        (item.description ?? '').toLowerCase().includes(term) ||
        item.permissions.some((perm) => perm.code.toLowerCase().includes(term))
      );
    });
  });

  protected readonly hasResults = computed(() => this.filteredCatalog().length > 0);
  protected readonly hasFilters = computed(
    () => this.searchTerm().trim().length > 0 || this.typeFilter() !== 'all',
  );

  protected readonly hasPlanChanges = computed(() => {
    const mod = this.editingModule();
    if (!mod) {
      return false;
    }

    const before = sortedIds(mod.plans.map((p) => p.id));
    const after = sortedIds(this.selectedPlanIds());

    if (before.length !== after.length) {
      return true;
    }

    return before.some((id, idx) => id !== after[idx]);
  });

  protected readonly removedAffectedTenants = computed(() => {
    const mod = this.editingModule();
    if (!mod) {
      return 0;
    }

    const selected = new Set(this.selectedPlanIds());
    const removedIds = mod.plans.filter((p) => !selected.has(p.id)).map((p) => p.id);
    if (removedIds.length === 0) {
      return 0;
    }

    const planMap = new Map(this.plans().map((plan) => [plan.id, plan.tenantsCount]));
    return removedIds.reduce((sum, id) => sum + (planMap.get(id) ?? 0), 0);
  });

  protected readonly needsRemovalConfirm = computed(() => this.removedAffectedTenants() > 0);

  protected readonly canSavePlans = computed(
    () =>
      Boolean(this.editingModule()) &&
      this.hasPlanChanges() &&
      !this.savingPlans() &&
      (!this.needsRemovalConfirm() || this.confirmRemoval()),
  );

  private readonly planChanges = trackChanges(() => this.selectedPlanIds(), () => this.editingModule() !== null);

  constructor() {
    void this.load();
  }

  protected clearFilters(): void {
    this.searchControl.setValue('');
    this.filterControl.setValue('all');
  }

  protected openPermissionsModal(item: PlatformModuleCatalogItem): void {
    this.permissionsModule.set(item);
  }

  protected closePermissionsModal(): void {
    this.permissionsModule.set(null);
  }

  protected openPlansModal(item: PlatformModuleCatalogItem): void {
    if (!item.assignable) {
      return;
    }

    this.confirmRemovalControl.setValue(false);
    this.selectedPlanIds.set(sortedIds(item.plans.map((p) => p.id)));
    this.editingModule.set(item);
    this.planChanges.start();
  }

  protected closePlansModal(): void {
    if (this.savingPlans()) {
      return;
    }

    if (this.editingModule()) this.planChanges.leave(() => this.editingModule.set(null));
  }

  protected closeModals(): void {
    this.closePermissionsModal();
    this.closePlansModal();
  }

  protected isPlanSelected(planId: string): boolean {
    return this.selectedPlanIds().includes(planId);
  }

  protected togglePlan(planId: string, enabled: boolean): void {
    this.selectedPlanIds.update((current) => {
      const next = enabled
        ? [...new Set([...current, planId])]
        : current.filter((id) => id !== planId);

      return sortedIds(next);
    });

    if (!this.needsRemovalConfirm()) {
      this.confirmRemovalControl.setValue(false);
    }
  }

  protected async saveModulePlans(): Promise<void> {
    const mod = this.editingModule();
    if (!mod || !this.canSavePlans()) {
      return;
    }

    this.savingPlans.set(true);

    try {
      const updated = await firstValueFrom(
        this.modulesApi.setModulePlans(
          mod.code,
          this.selectedPlanIds(),
          this.needsRemovalConfirm() ? this.confirmRemoval() : undefined,
        ),
      );
      this.catalog.update((current) =>
        current.map((item) => (item.code === updated.code ? updated : item)),
      );
      this.editingModule.set(null);
      this.notifications.success('Disponibilidad del módulo actualizada.');
    } catch (error) {
      if (!isAppError(error)) {
        this.notifications.error(
          error instanceof Error ? error.message : 'No pudimos actualizar los planes del módulo.',
        );
      }
    } finally {
      this.savingPlans.set(false);
    }
  }

  private async load(): Promise<void> {
    this.loading.set(true);

    try {
      const { catalog, plans } = await firstValueFrom(
        forkJoin({
          catalog: this.modulesApi.listCatalog(),
          plans: this.plansApi.list(),
        }),
      );
      this.catalog.set(catalog);
      this.plans.set(plans);
    } catch {
      this.catalog.set([]);
    } finally {
      this.loading.set(false);
    }
  }
}
