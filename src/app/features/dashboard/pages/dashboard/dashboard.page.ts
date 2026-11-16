import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { SessionService } from '@core/auth/services/session.service';
import { PermissionService } from '@core/permissions/services/permission.service';
import { TenantService } from '@core/tenant/services/tenant.service';
import { ButtonComponent } from '@shared/components/button/button.component';
import { DateRangePickerComponent, type DateRangeValue } from '@shared/components';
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
import type { DashboardAnalytics } from '../../models/dashboard.model';
import { DashboardService } from '../../services/dashboard.service';

const SKELETON_METRICS = [0, 1, 2, 3];
const SKELETON_CHARTS = [0, 1, 2];
const SKELETON_PANELS = [0, 1];

const EMPTY_ANALYTICS: DashboardAnalytics = {
  productivity: { points: [] },
  projectStatus: { completed: 0, inProgress: 0, notStarted: 0, cancelled: 0 },
  recentProjects: [],
  recentAssignments: [],
  recentNotifications: [],
};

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
  private readonly sessionService = inject(SessionService);
  private readonly tenantService = inject(TenantService);
  private readonly permissionService = inject(PermissionService);

  protected readonly projectsUrl = APP_URLS.app.projects;
  protected readonly assignmentsUrl = APP_URLS.app.assignments;
  protected readonly notificationsUrl = APP_URLS.app.notifications;

  protected readonly skeletonMetrics = SKELETON_METRICS;
  protected readonly skeletonCharts = SKELETON_CHARTS;
  protected readonly skeletonPanels = SKELETON_PANELS;

  protected readonly loading = this.dashboard.loading;
  protected readonly failed = this.dashboard.failed;
  protected readonly summary = this.dashboard.summary;
  protected readonly analytics = computed(() => this.dashboard.analytics() ?? EMPTY_ANALYTICS);

  protected readonly isFilterDrawerOpen = signal(false);
  protected readonly dateRangeLabel = signal('Fecha: 14 Julio, 2023 - 14 Agosto, 2023');

  protected readonly locale = computed(() => this.tenantService.settings()?.locale ?? 'es');
  protected readonly timezone = computed(() => this.tenantService.settings()?.timezone);

  private readonly accessContext = computed<DashboardAccessContext>(() => ({
    isFeatureEnabled: (feature) => this.tenantService.isFeatureEnabled(feature),
    hasAnyPermission: (permissions) => this.permissionService.hasAnyPermission(permissions),
  }));

  protected readonly metrics = computed(() => {
    const summary = this.dashboard.summary();
    return summary ? filterAccessible(createDashboardMetrics(summary), this.accessContext()) : [];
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
    this.dashboard.load();
  }

  protected openFilterDrawer(): void {
    this.isFilterDrawerOpen.set(true);
  }

  protected closeFilterDrawer(): void {
    this.isFilterDrawerOpen.set(false);
  }

  protected onDateRangeChanged(range: DateRangeValue): void {
    this.dateRangeLabel.set(range.label);
    this.dashboard.load({ force: true });
  }

  protected onFilterApplied(criteria: DashboardFilterCriteria): void {
    if (criteria.dateRange.label) {
      this.dateRangeLabel.set(`Fecha: ${criteria.dateRange.label}`);
    }
    this.dashboard.load({ force: true });
  }

  protected reload(): void {
    this.dashboard.load({ force: true });
  }
}
