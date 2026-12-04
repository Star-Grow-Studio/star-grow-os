import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import type { TenantStatus } from '@core/tenant/models/tenant.model';
import { BadgeComponent } from '@shared/components/badge/badge.component';
import { BrandLogoComponent } from '@shared/components/brand-logo/brand-logo.component';
import { ButtonComponent } from '@shared/components/button/button.component';
import { DataTableComponent, type DataColumn } from '@shared/components/data-table/data-table.component';
import { EmptyStateComponent } from '@shared/components/empty-state/empty-state.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import type { IconName } from '@shared/components/icon/icon-registry';
import { SegmentedComponent } from '@shared/components/segmented/segmented.component';
import { StatCardComponent, type StatTone } from '@shared/components/stat-card/stat-card.component';
import { TextFieldComponent } from '@shared/components/text-field/text-field.component';
import { APP_URLS } from '@shared/constants/route-paths';

import { planById, type TenantPlan } from '../../models/tenant-plan.model';
import {
  TENANT_STATUS_FILTERS,
  isTenantStatusFilter,
  statusPresentation,
  type TenantStatusFilter,
  type TenantStatusPresentation,
} from '../../models/tenant-status.presentation';
import type { TenantSummary } from '../../models/tenant-summary.model';
import { tenantUrl } from '../../models/tenant-wizard.model';
import { TenantsApi } from '../../services/tenants-api';

/** Métrica mostrada en la cabecera. */
interface TenantMetric {
  readonly label: string;
  readonly value: number;
  readonly icon: IconName;
  readonly tone: StatTone;
  readonly hint: string;
}

const SKELETON_ROWS = [0, 1, 2, 3];
const PERCENT_MAX = 100;

const TENANT_COLUMNS: readonly DataColumn<TenantSummary>[] = [
  { key: 'company', header: 'Empresa', width: '30%' },
  { key: 'status', header: 'Estado', width: '13%' },
  { key: 'plan', header: 'Plan', width: '12%' },
  { key: 'users', header: 'Usuarios', width: '11%' },
  { key: 'projects', header: 'Proyectos', width: '11%' },
  { key: 'created', header: 'Alta', width: '12%' },
  { key: 'actions', header: '', width: '11%', align: 'right' },
];

/**
 * Centro de control de empresas.
 *
 * Muestra métricas globales, búsqueda, filtro por estado y tabla organizada de
 * organizaciones con acceso directo a cada ficha.
 */
@Component({
  selector: 'sg-tenants-page',
  imports: [
    BadgeComponent,
    BrandLogoComponent,
    ButtonComponent,
    DataTableComponent,
    EmptyStateComponent,
    IconComponent,
    ReactiveFormsModule,
    RouterLink,
    SegmentedComponent,
    StatCardComponent,
    TextFieldComponent,
  ],
  templateUrl: './tenants.page.html',
  styleUrl: './tenants.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TenantsPage {
  private readonly api = inject(TenantsApi);
  private readonly router = inject(Router);

  protected readonly createUrl = `${APP_URLS.platform.tenants}/new`;
  protected readonly filters = TENANT_STATUS_FILTERS;
  protected readonly columns = TENANT_COLUMNS;
  protected readonly skeletonRows = SKELETON_ROWS;
  protected readonly trackTenant = (tenant: TenantSummary): string => tenant.id;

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

  protected detailUrl(tenant: TenantSummary): string {
    return `${APP_URLS.platform.tenants}/${tenant.slug}`;
  }

  protected domainLabel(tenant: TenantSummary): string {
    return tenantUrl(tenant.domain.subdomain);
  }

  protected statusFor(tenant: TenantSummary): TenantStatusPresentation {
    return statusPresentation(tenant.status);
  }

  protected planFor(tenant: TenantSummary): TenantPlan {
    return planById(tenant.plan);
  }

  protected utilization(used: number, limit: number): number {
    if (limit <= 0) {
      return 0;
    }

    return Math.min(Math.round((used / limit) * PERCENT_MAX), PERCENT_MAX);
  }

  protected createdLabel(tenant: TenantSummary): string {
    const date = new Date(tenant.createdAt);

    if (Number.isNaN(date.getTime())) {
      return '—';
    }

    return new Intl.DateTimeFormat('es', { dateStyle: 'medium' }).format(date);
  }

  protected openTenant(tenant: TenantSummary, event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    if (target?.closest('a, button')) {
      return;
    }

    void this.router.navigateByUrl(this.detailUrl(tenant));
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
