import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { SessionService } from '@core/auth/services/session.service';
import { PermissionService } from '@core/permissions/services/permission.service';
import { TenantService } from '@core/tenant/services/tenant.service';
import { ButtonComponent } from '@shared/components/button/button.component';
import { EmptyStateComponent } from '@shared/components/empty-state/empty-state.component';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';
import { StatCardComponent } from '@shared/components/stat-card/stat-card.component';
import { APP_URLS } from '@shared/constants/route-paths';
import { RevealDirective } from '@shared/directives/reveal.directive';
import { formatLongDate, formatTime } from '@shared/utils/date.util';

import { ProductivityChartComponent } from '../../components/productivity-chart/productivity-chart.component';
import { ProjectStatusChartComponent } from '../../components/project-status-chart/project-status-chart.component';
import { QuickActionsComponent } from '../../components/quick-actions/quick-actions.component';
import { RecentAssignmentsComponent } from '../../components/recent-assignments/recent-assignments.component';
import { RecentNotificationsComponent } from '../../components/recent-notifications/recent-notifications.component';
import { RecentProjectsComponent } from '../../components/recent-projects/recent-projects.component';
import {
  filterAccessible,
  type DashboardAccessContext,
} from '../../models/dashboard-access.util';
import { DASHBOARD_QUICK_ACTIONS, createDashboardMetrics } from '../../models/dashboard-kpis';
import type { DashboardAnalytics } from '../../models/dashboard.model';
import { DashboardService } from '../../services/dashboard.service';

/** Tarjetas de esqueleto que reproducen la rejilla de métricas. */
const SKELETON_METRICS = [0, 1, 2, 3];

/** Esqueletos de los gráficos y del listado de la primera fila analítica. */
const SKELETON_CHARTS = [0, 1, 2];

/** Esqueletos de la tabla de asignaciones y del listado de avisos. */
const SKELETON_PANELS = [0, 1];

/**
 * Contenido analítico vacío.
 *
 * Los bloques reciben siempre datos: mientras no hay respuesta de la API se
 * dibuja el esqueleto, así que este valor sólo cubre una respuesta incompleta.
 */
const EMPTY_ANALYTICS: DashboardAnalytics = {
  productivity: { points: [] },
  projectStatus: { completed: 0, inProgress: 0, notStarted: 0, cancelled: 0 },
  recentProjects: [],
  recentAssignments: [],
  recentNotifications: [],
};

/** Hora a partir de la cual el saludo es «Buenas tardes». */
const AFTERNOON_HOUR = 12;

/** Hora a partir de la cual el saludo es «Buenas noches». */
const EVENING_HOUR = 20;

/**
 * Panel inicial del tenant.
 *
 * Responde de un vistazo a «¿qué está pasando en la operación?»: indicadores y,
 * debajo, la lectura analítica (productividad, estado del portafolio, proyectos
 * y asignaciones recientes y avisos). Todo lo que se muestra está condicionado
 * por los módulos contratados y los permisos del usuario, de modo que la misma
 * página sirve a cualquier rol.
 *
 * La página compone bloques: cada tarjeta analítica vive en su propio
 * componente y recibe sus datos ya resueltos por el servicio del panel.
 * Mientras llegan, se dibuja un esqueleto con la estructura real, así que el
 * contenido no «salta» al aparecer.
 */
@Component({
  selector: 'sg-dashboard-page',
  imports: [
    ButtonComponent,
    EmptyStateComponent,
    ProductivityChartComponent,
    ProjectStatusChartComponent,
    QuickActionsComponent,
    RecentAssignmentsComponent,
    RecentNotificationsComponent,
    RecentProjectsComponent,
    RevealDirective,
    SkeletonComponent,
    StatCardComponent,
  ],
  templateUrl: './dashboard.page.html',
  styleUrl: './dashboard.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardPage {
  private readonly dashboard = inject(DashboardService);
  private readonly tenantService = inject(TenantService);
  private readonly sessionService = inject(SessionService);
  private readonly permissionService = inject(PermissionService);

  protected readonly skeletonMetrics = SKELETON_METRICS;
  protected readonly skeletonCharts = SKELETON_CHARTS;
  protected readonly skeletonPanels = SKELETON_PANELS;

  protected readonly projectsUrl = APP_URLS.app.projects;
  protected readonly assignmentsUrl = APP_URLS.app.assignments;
  protected readonly notificationsUrl = APP_URLS.app.notifications;

  protected readonly loading = this.dashboard.loading;
  protected readonly failed = this.dashboard.failed;

  /** Bloques analíticos, ya resueltos por el servicio del panel. */
  protected readonly analytics = computed(() => this.dashboard.analytics() ?? EMPTY_ANALYTICS);

  protected readonly locale = computed(() => this.tenantService.settings()?.locale ?? 'es');
  protected readonly timezone = computed(() => this.tenantService.settings()?.timezone);

  protected readonly greeting = computed(() => {
    const salutation = greetingFor(new Date());
    const firstName = this.sessionService.user()?.firstName ?? '';

    return firstName.length > 0 ? `${salutation}, ${firstName}` + "👋🏻" : salutation;
  });

  protected readonly subtitle = computed(
    () => `Aquí tienes un resumen de la operación de ${this.tenantName()}.`,
  );

  protected readonly todayLabel = computed(() =>
    formatLongDate(new Date(), { locale: this.locale(), timezone: this.timezone() }),
  );

  protected readonly updatedLabel = computed(() => {
    const overview = this.dashboard.overview();

    return overview
      ? formatTime(overview.updatedAt, { locale: this.locale(), timezone: this.timezone() })
      : '';
  });

  /** Indicadores visibles para el rol y los módulos activos. */
  protected readonly metrics = computed(() => {
    const summary = this.dashboard.summary();

    return summary ? filterAccessible(createDashboardMetrics(summary), this.accessContext()) : [];
  });

  /** Atajos permitidos al usuario (requieren permiso de gestión). */
  protected readonly quickActions = computed(() =>
    filterAccessible(DASHBOARD_QUICK_ACTIONS, this.accessContext()),
  );

  private readonly tenantName = computed(
    () => this.tenantService.tenant()?.name ?? 'tu empresa',
  );

  /**
   * Puente entre las reglas de acceso del panel y los servicios de contexto.
   * Los bloques se filtran en `computed`, nunca en la plantilla.
   */
  private readonly accessContext = computed<DashboardAccessContext>(() => ({
    isFeatureEnabled: (feature) => this.tenantService.isFeatureEnabled(feature),
    hasAnyPermission: (permissions) => this.permissionService.hasAnyPermission(permissions),
  }));

  constructor() {
    this.dashboard.load();
  }

  protected reload(): void {
    this.dashboard.load({ force: true });
  }
}

/** Saludo según la hora del dispositivo. */
function greetingFor(date: Date): string {
  const hour = date.getHours();

  if (hour < AFTERNOON_HOUR) {
    return 'Buenos días';
  }

  return hour < EVENING_HOUR ? 'Buenas tardes' : 'Buenas noches';
}
