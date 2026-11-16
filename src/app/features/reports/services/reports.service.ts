import { Injectable, computed, inject, signal } from '@angular/core';
import { StorageService } from '@core/storage/services/storage.service';
import { NotificationService } from '@core/notifications/services/notification.service';
import type { SelectOption } from '@shared/components/select/select.component';

import type {
  GenerateReportDto,
  ReportFilters,
  ReportFormat,
  ReportItem,
} from '../models/report.model';
import { REPORT_TYPE_MAP } from '../models/report.model';
import { INITIAL_REPORTS_SEED } from '../models/reports-seed.data';

const STORAGE_KEY = 'opera_reports_dataset_v1';

@Injectable({
  providedIn: 'root',
})
export class ReportsService {
  private readonly storageService: StorageService;
  private readonly notificationService: NotificationService;

  readonly reports = signal<readonly ReportItem[]>([]);
  readonly filters = signal<ReportFilters>({
    search: '',
    projectId: 'all',
    type: 'all',
    status: 'all',
  });
  readonly selectedReportId = signal<string | null>(null);
  readonly isGenerating = signal(false);

  constructor(
    storageService?: StorageService,
    notificationService?: NotificationService,
  ) {
    if (storageService) {
      this.storageService = storageService;
    } else {
      try {
        this.storageService = inject(StorageService);
      } catch {
        this.storageService = {
          read: () => null,
          write: () => {},
        } as unknown as StorageService;
      }
    }

    if (notificationService) {
      this.notificationService = notificationService;
    } else {
      try {
        this.notificationService = inject(NotificationService);
      } catch {
        this.notificationService = {
          success: () => {},
          error: () => {},
          warning: () => {},
        } as unknown as NotificationService;
      }
    }

    this.loadInitialData();
  }

  private loadInitialData(): void {
    const saved = this.storageService.read<ReportItem[]>(STORAGE_KEY);
    if (saved && Array.isArray(saved) && saved.length > 0) {
      const sanitized = saved.map((r) => ({
        ...r,
        title: r.title.replace(/\bde\s+Obra\b/gi, 'del Proyecto'),
      }));
      this.reports.set(sanitized);
    } else {
      this.reports.set(INITIAL_REPORTS_SEED);
      this.storageService.write(STORAGE_KEY, INITIAL_REPORTS_SEED);
    }
  }

  private persist(data: readonly ReportItem[]): void {
    this.reports.set(data);
    this.storageService.write(STORAGE_KEY, data);
  }

  // KPIs
  readonly kpis = computed(() => {
    const list = this.reports();
    const total = list.length;
    const thisMonth = list.filter((r) => r.createdAt.startsWith('2026-11')).length;
    const totalDownloads = list.reduce((sum, r) => sum + r.downloadCount, 0);

    const avgCompliance =
      total > 0
        ? Math.round(
            list.reduce((sum, r) => sum + r.summaryMetrics.complianceRate, 0) / total,
          )
        : 100;

    return {
      total,
      thisMonth,
      totalDownloads,
      avgCompliance,
    };
  });

  // Opciones de Select
  readonly projectOptions: readonly SelectOption[] = [
    { value: 'all', label: 'Todos los proyectos' },
    { value: 'p-1', label: 'Conjunto Residencial Nuvolí 53' },
    { value: 'p-2', label: 'Centro Empresarial Connecta' },
    { value: 'p-3', label: 'Torre Médica Sanitas' },
    { value: 'multi', label: 'Consolidado Multi-Proyecto' },
  ];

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
  readonly filteredReports = computed<readonly ReportItem[]>(() => {
    const list = this.reports();
    const { search, projectId, type, status } = this.filters();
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
  });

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

  generateReport(dto: GenerateReportDto): ReportItem {
    const newId = `rep-${Date.now().toString().slice(-4)}`;
    const projectsMap: Record<string, string> = {
      'p-1': 'Conjunto Residencial Nuvolí 53',
      'p-2': 'Centro Empresarial Connecta',
      'p-3': 'Torre Médica Sanitas',
    };

    const projectName = dto.projectId ? projectsMap[dto.projectId] ?? 'Proyecto General' : 'Consolidado Portafolio Multi-Proyecto';

    const newReport: ReportItem = {
      id: newId,
      tenantId: 'tenant-opera-01',
      projectId: dto.projectId,
      projectName,
      title: dto.title.trim() || `${REPORT_TYPE_MAP[dto.type].label} - ${projectName}`,
      type: dto.type,
      periodStart: dto.periodStart,
      periodEnd: dto.periodEnd,
      status: 'ready',
      format: dto.format,
      fileSizeBytes: dto.format === 'PDF' ? 3200000 : 750000,
      fileSizeFormatted: dto.format === 'PDF' ? '3.2 MB' : '750 KB',
      createdBy: 'usr-admin-01',
      authorName: 'Ing. Laura Restrepo (Asignador)',
      createdAt: new Date().toISOString(),
      downloadCount: 0,
      summaryMetrics: {
        assignmentsTotal: 50,
        assignmentsCompleted: 47,
        evidencesCaptured: 104,
        nonCompliancesOpen: 1,
        nonCompliancesResolved: 5,
        complianceRate: 94,
      },
    };

    this.persist([newReport, ...this.reports()]);
    this.notificationService.success(
      `Informe «${newReport.title}» generado exitosamente en formato ${newReport.format}.`,
    );
    return newReport;
  }

  downloadReport(id: string, format: ReportFormat): void {
    const current = this.reports();
    const idx = current.findIndex((r) => r.id === id);
    if (idx === -1) return;

    const target = current[idx];
    const updated = {
      ...target,
      downloadCount: target.downloadCount + 1,
    };

    const next = [...current];
    next[idx] = updated;
    this.persist(next);

    // Simulación de descarga de archivo para el usuario
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      const blob = new Blob(
        [
          `SISTEMA DE GESTIÓN OPERATIVA Y CONTROL DE PROYECTOS\nInforme: ${target.title}\nProyecto: ${target.projectName}\nPeriodo: ${target.periodStart} a ${target.periodEnd}\nGenerado: ${new Date().toLocaleString()}\nCumplimiento: ${target.summaryMetrics.complianceRate}%\nTareas: ${target.summaryMetrics.assignmentsCompleted}/${target.summaryMetrics.assignmentsTotal}\nEvidencias: ${target.summaryMetrics.evidencesCaptured}\n`,
        ],
        { type: format === 'PDF' ? 'application/pdf' : 'application/vnd.ms-excel' },
      );
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${target.title.replace(/\s+/g, '_')}.${format === 'PDF' ? 'pdf' : 'csv'}`;
      a.click();
      window.URL.revokeObjectURL(url);
    }

    this.notificationService.success(
      `Descargando «${target.title}» en formato ${format}…`,
    );
  }

  deleteReport(id: string): void {
    const current = this.reports();
    const target = current.find((r) => r.id === id);
    if (!target) return;

    const next = current.filter((r) => r.id !== id);
    this.persist(next);
    if (this.selectedReportId() === id) {
      this.selectedReportId.set(null);
    }
    this.notificationService.success(`Informe «${target.title}» eliminado.`);
  }
}
