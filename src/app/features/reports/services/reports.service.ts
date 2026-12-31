import { Injectable, computed, inject, signal } from '@angular/core';
import { finalize } from 'rxjs';

import { ApiService } from '@core/http/api.service';
import { NotificationService } from '@core/notifications/services/notification.service';
import { PermissionService } from '@core/permissions/services/permission.service';
import type { SelectOption } from '@shared/components/select/select.component';
import { toIsoDate } from '@shared/components/date-field/date-field.component';

import type {
  GenerateReportDto,
  ReportFilters,
  ReportFormat,
  ReportItem,
  ReportSummaryMetrics,
} from '../models/report.model';

type ApiReport = Omit<ReportItem, 'fileSizeFormatted' | 'summaryMetrics'> & {
  readonly summaryMetrics: ReportSummaryMetrics | null;
};

const NO_METRICS: ReportSummaryMetrics = {
  assignmentsTotal: 0,
  assignmentsCompleted: 0,
  evidencesCaptured: 0,
  nonCompliancesOpen: 0,
  nonCompliancesResolved: 0,
  complianceRate: 0,
};

/** Cada cuánto se pregunta por un informe que se está generando. */
const POLL_MS = 1500;

function fileSize(bytes: number): string {
  if (!bytes) return '—';
  return bytes < 1_048_576 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1_048_576).toFixed(1)} MB`;
}

const toItem = (r: ApiReport): ReportItem => ({
  ...r,
  fileSizeFormatted: fileSize(r.fileSizeBytes),
  summaryMetrics: r.summaryMetrics ?? NO_METRICS,
});

@Injectable({
  providedIn: 'root',
})
export class ReportsService {
  private readonly api = inject(ApiService);
  private readonly notificationService = inject(NotificationService);
  private readonly permissions = inject(PermissionService);
  private poll?: ReturnType<typeof setTimeout>;

  readonly reports = signal<readonly ReportItem[]>([]);
  readonly projects = signal<readonly SelectOption[]>([]);
  readonly filters = signal<ReportFilters>({
    search: '',
    projectId: 'all',
    type: 'all',
    status: 'all',
  });
  readonly selectedReportId = signal<string | null>(null);

  /** Quien solo consulta ve y descarga. */
  readonly canGenerate = computed(() => this.permissions.hasBackendPermission('reports:export'));
  readonly canDelete = computed(() => this.permissions.hasBackendPermission('reports:delete'));

  /** Hasta la primera respuesta; las recargas conservan lo que ya se ve. */
  readonly loading = signal(true);

  load(): void {
    clearTimeout(this.poll);
    this.api.get<ApiReport[]>('/reports').pipe(finalize(() => this.loading.set(false))).subscribe((list) => {
      this.reports.set(list.map(toItem));
      if (list.some((r) => r.status === 'generating')) this.poll = setTimeout(() => this.load(), POLL_MS);
    });
  }

  loadProjects(): void {
    if (!this.canGenerate()) return;
    this.api
      .get<{ items: { id: string; name: string }[] }>('/projects', { params: { limit: 100 } })
      .subscribe(({ items }) => this.projects.set(items.map((p) => ({ value: p.id, label: p.name }))));
  }

  // KPIs
  readonly kpis = computed(() => {
    const list = this.reports();
    const month = toIsoDate(new Date()).slice(0, 7);
    const measured = list.filter((r) => r.status === 'ready' && r.summaryMetrics.assignmentsTotal > 0);
    return {
      total: list.length,
      thisMonth: list.filter((r) => toIsoDate(new Date(r.createdAt)).startsWith(month)).length,
      totalDownloads: list.reduce((sum, r) => sum + r.downloadCount, 0),
      avgCompliance: measured.length
        ? Math.round(measured.reduce((sum, r) => sum + r.summaryMetrics.complianceRate, 0) / measured.length)
        : null,
    };
  });

  // Opciones de Select: los proyectos que aparecen en los informes.
  readonly projectOptions = computed<readonly SelectOption[]>(() => [
    { value: 'all', label: 'Todos los proyectos' },
    ...new Map(
      this.reports()
        .filter((r) => r.projectId)
        .map((r) => [r.projectId!, { value: r.projectId!, label: r.projectName }]),
    ).values(),
    { value: 'multi', label: 'Consolidado Multi-Proyecto' },
  ]);

  readonly typeOptions: readonly SelectOption[] = [
    { value: 'all', label: 'Todos los tipos de informe' },
    { value: 'weekly_progress', label: 'Avance Semanal del Proyecto' },
    { value: 'monthly_executive', label: 'Ejecutivo Mensual' },
    { value: 'quality_audit', label: 'Auditoría y No Conformidades' },
    { value: 'evidence_summary', label: 'Dossier de Evidencias' },
  ];

  readonly statusOptions: readonly SelectOption[] = [
    { value: 'all', label: 'Todos los estados' },
    { value: 'ready', label: 'Disponible para descarga' },
    { value: 'generating', label: 'En proceso de generación' },
    { value: 'error', label: 'Con incidencias' },
  ];

  // Listado filtrado
  readonly filteredReports = computed<readonly ReportItem[]>(() =>
    this.applyFilters(this.reports(), this.filters()),
  );

  /** Conteo por estado con los demás filtros aplicados (chips de la vista móvil). */
  readonly statusCounts = computed<Record<string, number>>(() => {
    const base = this.applyFilters(this.reports(), { ...this.filters(), status: 'all' });
    const counts: Record<string, number> = { all: base.length };
    for (const r of base) counts[r.status] = (counts[r.status] ?? 0) + 1;
    return counts;
  });

  private applyFilters(list: readonly ReportItem[], filters: ReportFilters): readonly ReportItem[] {
    const { search, projectId, type, status } = filters;
    const q = search.trim().toLowerCase();

    return list.filter((r) => {
      // Búsqueda textual
      if (q) {
        const matchesTitle = r.title.toLowerCase().includes(q);
        const matchesProject = r.projectName.toLowerCase().includes(q);
        const matchesAuthor = r.authorName.toLowerCase().includes(q);
        const matchesPeriod = `${r.periodStart} ${r.periodEnd}`.includes(q);
        if (!matchesTitle && !matchesProject && !matchesAuthor && !matchesPeriod) {
          return false;
        }
      }

      // Filtro de proyecto
      if (projectId !== 'all') {
        if (projectId === 'multi' && r.projectId !== null) return false;
        if (projectId !== 'multi' && r.projectId !== projectId) return false;
      }

      // Filtro de tipo
      if (type !== 'all' && r.type !== type) {
        return false;
      }

      // Filtro de estado
      if (status !== 'all' && r.status !== status) {
        return false;
      }

      return true;
    });
  }

  readonly selectedReport = computed<ReportItem | null>(() => {
    const id = this.selectedReportId();
    if (!id) return null;
    return this.reports().find((r) => r.id === id) ?? null;
  });

  readonly hasActiveFilters = computed(() => {
    const f = this.filters();
    return f.search !== '' || f.projectId !== 'all' || f.type !== 'all' || f.status !== 'all';
  });

  setFilter(key: keyof ReportFilters, value: string): void {
    this.filters.update((f) => ({ ...f, [key]: value }));
  }

  resetFilters(): void {
    this.filters.set({
      search: '',
      projectId: 'all',
      type: 'all',
      status: 'all',
    });
  }

  selectReport(id: string | null): void {
    this.selectedReportId.set(id);
  }

  generateReport(dto: GenerateReportDto): void {
    const { title, projectId, ...rest } = dto;
    this.api
      .post<ApiReport>('/reports', { ...rest, ...(title && { title }), ...(projectId && { projectId }) })
      .subscribe({
        next: (report) => {
          this.notificationService.success(`Generando «${report.title}»…`);
          this.load();
        },
        error: () => undefined,
      });
  }

  downloadReport(id: string, format: ReportFormat): void {
    const target = this.reports().find((r) => r.id === id);
    if (!target) return;
    this.api.download(`/reports/${id}/download`, { params: { format } }).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${target.title.replace(/[^\p{L}\p{N}]+/gu, '_')}.${format === 'PDF' ? 'pdf' : 'xlsx'}`;
        a.click();
        URL.revokeObjectURL(url);
        this.load();
      },
      error: () => undefined,
    });
  }

  deleteReport(id: string): void {
    const target = this.reports().find((r) => r.id === id);
    if (!target) return;
    this.api.delete(`/reports/${id}`).subscribe({
      next: () => {
        this.reports.update((list) => list.filter((r) => r.id !== id));
        if (this.selectedReportId() === id) this.selectedReportId.set(null);
        this.notificationService.success(`Informe «${target.title}» eliminado.`);
      },
      error: () => undefined,
    });
  }
}
