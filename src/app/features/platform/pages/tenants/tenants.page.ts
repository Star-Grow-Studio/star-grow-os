import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';

import type { TenantStatus } from '@core/tenant/models/tenant.model';
import { ButtonComponent } from '@shared/components/button/button.component';
import { EmptyStateComponent } from '@shared/components/empty-state/empty-state.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import type { IconName } from '@shared/components/icon/icon-registry';
import { SegmentedComponent } from '@shared/components/segmented/segmented.component';
import { StatCardComponent, type StatTone } from '@shared/components/stat-card/stat-card.component';
import { TextFieldComponent } from '@shared/components/text-field/text-field.component';
import { APP_URLS } from '@shared/constants/route-paths';

import {
  TENANT_STATUS_FILTERS,
  isTenantStatusFilter,
  type TenantStatusFilter,
} from '../../models/tenant-status.presentation';
import type { TenantSummary } from '../../models/tenant-summary.model';
import { TenantsApi } from '../../services/tenants-api';
import { TenantListItemComponent } from './components/tenant-list-item/tenant-list-item.component';

/** Métrica mostrada en la cabecera. */
interface TenantMetric {
  readonly label: string;
  readonly value: number;
  readonly icon: IconName;
  readonly tone: StatTone;
  readonly hint: string;
}

const SKELETON_ROWS = [0, 1, 2];

/**
 * Centro de control de empresas.
 *
 * No es una tabla administrativa: combina métricas, búsqueda, filtros y cards
 * accionables. El filtrado es local (el backend recibirá los criterios cuando
 * exista paginación real).
 */
@Component({
  selector: 'sg-tenants-page',
  imports: [
    ButtonComponent,
    EmptyStateComponent,
    ReactiveFormsModule,
    SegmentedComponent,
    StatCardComponent,
    TenantListItemComponent,
    TextFieldComponent,
  ],
  templateUrl: './tenants.page.html',
  styleUrl: './tenants.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TenantsPage {
  private readonly api = inject(TenantsApi);

  protected readonly createUrl = `${APP_URLS.platform.tenants}/new`;
  protected readonly filters = TENANT_STATUS_FILTERS;
  protected readonly skeletonRows = SKELETON_ROWS;

  protected readonly tenants = signal<readonly TenantSummary[]>([]);
  protected readonly loading = signal(true);

  protected readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly filterControl = new FormControl<TenantStatusFilter>('all', {
    nonNullable: true,
  });

  private readonly searchTerm = toSignal(this.searchControl.valueChanges, {
    initialValue: this.searchControl.value,
  });
  private readonly filterValue = toSignal(this.filterControl.valueChanges, {
    initialValue: this.filterControl.value,
  });

  /** Filtro validado: cualquier valor inesperado cae en «Todas». */
  protected readonly statusFilter = computed<TenantStatusFilter>(() => {
    const value = this.filterValue();

    return isTenantStatusFilter(value) ? value : 'all';
  });

  protected readonly metrics = computed<readonly TenantMetric[]>(() => {
    const tenants = this.tenants();
    const countBy = (status: TenantStatus): number =>
      tenants.filter((tenant) => tenant.status === status).length;

    return [
      {
        label: 'Empresas',
        value: tenants.length,
        icon: 'building',
        tone: 'primary',
        hint: 'Total en la plataforma',
      },
      {
        label: 'Activas',
        value: countBy('active'),
        icon: 'check-circle',
        tone: 'success',
        hint: 'Operando con normalidad',
      },
      {
        label: 'En prueba',
        value: countBy('trial'),
        icon: 'clock',
        tone: 'warning',
        hint: 'Evaluando la plataforma',
      },
      {
        label: 'Suspendidas',
        value: countBy('suspended'),
        icon: 'alert',
        tone: 'danger',
        hint: 'Acceso bloqueado',
      },
    ];
  });

  protected readonly filteredTenants = computed<readonly TenantSummary[]>(() => {
    const term = this.searchTerm().trim().toLowerCase();
    const status = this.statusFilter();

    return this.tenants().filter((tenant) => {
      if (status !== 'all' && tenant.status !== status) {
        return false;
      }

      if (term.length === 0) {
        return true;
      }

      const searchable = [
        tenant.name,
        tenant.legalName ?? '',
        tenant.slug,
        tenant.domain.subdomain,
      ];

      return searchable.some((value) => value.toLowerCase().includes(term));
    });
  });

  protected readonly hasResults = computed(() => this.filteredTenants().length > 0);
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

  private async load(): Promise<void> {
    this.loading.set(true);

    try {
      this.tenants.set(await firstValueFrom(this.api.list()));
    } catch {
      // El interceptor de errores ya informa al usuario.
      this.tenants.set([]);
    } finally {
      this.loading.set(false);
    }
  }
}
