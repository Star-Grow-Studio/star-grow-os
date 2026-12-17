import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';

import { SessionService } from '@core/auth/services/session.service';
import { DateFormatService } from '@core/preferences/date-format.service';
import { PermissionService } from '@core/permissions/services/permission.service';
import { TenantService } from '@core/tenant/services/tenant.service';
import { ButtonComponent } from '@shared/components/button/button.component';
import {
  DateRangePickerComponent,
  type DateRangeValue,
} from '@shared/components';
import {
  formatStandardDate,
  parseStandardDate,
} from '@shared/components/date-range-picker/date-range-picker.component';
import { EmptyStateComponent } from '@shared/components/empty-state/empty-state.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';
import { APP_URLS } from '@shared/constants/route-paths';

import { ProductivityChartComponent } from '../../components/productivity-chart/productivity-chart.component';
import { ProjectStatusChartComponent } from '../../components/project-status-chart/project-status-chart.component';
import { QuickActionsComponent } from '../../components/quick-actions/quick-actions.component';
import { RecentAssignmentsComponent } from '../../components/recent-assignments/recent-assignments.component';
import { RecentNotificationsComponent } from '../../components/recent-notifications/recent-notifications.component';
import { RecentProjectsComponent } from '../../components/recent-projects/recent-projects.component';
import { DashboardFilterDrawerComponent } from '../../components/dashboard-filter-drawer/dashboard-filter-drawer.component';
import { OperaMetricCardComponent } from '../../components/opera-metric-card/opera-metric-card.component';
import type { DashboardFilterCriteria } from '../../models/dashboard-filter.model';
import {
  filterAccessible,
  type DashboardAccessContext,
} from '../../models/dashboard-access.util';
import { DASHBOARD_QUICK_ACTIONS, createDashboardMetrics } from '../../models/dashboard-kpis';
import type { DashboardOptions, DashboardQuery } from '../../models/dashboard.model';
import { DashboardService } from '../../services/dashboard.service';

const SKELETON_METRICS = [0, 1, 2, 3];
const SKELETON_CHARTS = [0, 1, 2];
const SKELETON_PANELS = [0, 1];

const EMPTY_OPTIONS: DashboardOptions = { projects: [], employees: [], activities: [] };

/** `yyyy-MM-dd` en hora local: es el día que la persona ve en el calendario. */
function toDay(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

@Component({
  selector: 'sg-dashboard-page',
  imports: [
    ButtonComponent,
    DateRangePickerComponent,
    EmptyStateComponent,
    IconComponent,
    SkeletonComponent,
    ProductivityChartComponent,
    ProjectStatusChartComponent,
    QuickActionsComponent,
    RecentAssignmentsComponent,
    RecentNotificationsComponent,
    RecentProjectsComponent,
    DashboardFilterDrawerComponent,
    OperaMetricCardComponent,
  ],
  templateUrl: './dashboard.page.html',
  styleUrl: './dashboard.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardPage {
  private readonly dashboard = inject(DashboardService);
  private readonly dates = inject(DateFormatService);
  private readonly sessionService = inject(SessionService);
  private readonly tenantService = inject(TenantService);
  private readonly permissionService = inject(PermissionService);

  protected readonly projectsUrl = APP_URLS.app.projects;
  protected readonly assignmentsUrl = APP_URLS.app.assignments;

  protected readonly skeletonMetrics = SKELETON_METRICS;
  protected readonly skeletonCharts = SKELETON_CHARTS;
  protected readonly skeletonPanels = SKELETON_PANELS;

  protected readonly loading = this.dashboard.loading;
  protected readonly failed = this.dashboard.failed;
  protected readonly summary = this.dashboard.summary;
  protected readonly analytics = this.dashboard.analytics;
  protected readonly scope = computed(() => this.dashboard.overview()?.scope ?? 'none');
  protected readonly options = computed(() => this.dashboard.overview()?.options ?? EMPTY_OPTIONS);

  protected readonly isFilterDrawerOpen = signal(false);
  /** Periodo que respondió el servidor, para mostrarlo en el panel de filtros. */
  protected readonly dateRangeLabel = signal('');
  private query: DashboardQuery = {};

  protected readonly locale = computed(() => this.tenantService.settings()?.locale ?? 'es');
  /** La zona que cada persona eligió en Preferencias. */
  protected readonly timezone = computed(() => this.dates.preferences().timezone);

  private readonly accessContext = computed<DashboardAccessContext>(() => ({
    isFeatureEnabled: (feature) => this.tenantService.isFeatureEnabled(feature),
    hasAnyPermission: (permissions) => this.permissionService.hasAnyPermission(permissions),
  }));

  protected readonly metrics = computed(() => {
    const summary = this.dashboard.summary();
    return summary
      ? filterAccessible(createDashboardMetrics(summary, this.scope()), this.accessContext())
      : [];
  });

  protected readonly quickActions = computed(() =>
    filterAccessible(DASHBOARD_QUICK_ACTIONS, this.accessContext())
  );

  protected readonly greeting = computed(() => {
    const firstName = this.sessionService.user()?.firstName ?? '';
    return firstName.length > 0 ? `Hola, ${firstName}` : 'Hola, bienvenido.';
  });

  protected readonly subtitle = signal(
    'Planifica, prioriza y completa tus tareas con facilidad'
  );

  constructor() {
    // Siempre fresco y sin filtros: el estado sobrevive a la navegación y a un cambio de cuenta.
    this.dashboard.load({ force: true, query: {} });

    effect(() => {
      const period = this.dashboard.overview()?.period;
      if (!period) return;
      const day = (value: string) => formatStandardDate(parseStandardDate(`${value}T00:00:00`));
      this.dateRangeLabel.set(`${day(period.from)} - ${day(period.to)}`);
    });
  }

  protected openFilterDrawer(): void {
    this.isFilterDrawerOpen.set(true);
  }

  protected closeFilterDrawer(): void {
    this.isFilterDrawerOpen.set(false);
  }

  protected onDateRangeChanged(range: DateRangeValue): void {
    this.search({ from: toDay(range.startDate), to: toDay(range.endDate) });
  }

  protected onFilterApplied(criteria: DashboardFilterCriteria): void {
    this.search(criteria);
  }

  protected reload(): void {
    this.dashboard.load({ force: true });
  }

  private search(changes: Partial<DashboardQuery>): void {
    this.query = { ...this.query, ...changes };
    this.dashboard.load({ force: true, query: this.query });
  }
}
