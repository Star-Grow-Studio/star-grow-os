import { Injectable, computed, inject, signal } from '@angular/core';
import type { Observable } from 'rxjs';

import { ApiService } from '@core/http/api.service';
import { NotificationService } from '@core/notifications/services/notification.service';
import type { SelectOption } from '@shared/components/select/select.component';
import type {
  ApproveEvidenceDto,
  EvidenceFilters,
  EvidenceItem,
  EvidenceKPIs,
  EvidenceStatus,
  EvidenceViewMode,
  RequestCorrectionsDto,
} from '../models/evidence.model';

const INITIAL_FILTERS: EvidenceFilters = {
  search: '',
  projectId: 'all',
  assignmentId: 'all',
  collaboratorId: 'all',
  status: 'all',
  dateRange: 'all',
};

interface ApiEvidence {
  readonly id: string;
  readonly actions?: readonly string[];
  readonly code: string;
  readonly title: string;
  readonly description: string | null;
  readonly status: EvidenceStatus;
  readonly photos: readonly string[];
  readonly projectId: string;
  readonly projectName: string;
  readonly projectCode: string;
  readonly areaName: string | null;
  readonly subareaName: string | null;
  readonly authorId: string;
  readonly authorName: string;
  readonly authorRole: string | null;
  readonly capturedAt: string;
  readonly createdAt: string;
  readonly fileSizeBytes: number;
  readonly mimeType: string;
  readonly latitude: number | null;
  readonly longitude: number | null;
  readonly note: string | null;
  readonly deadline: string | null;
  readonly reviewedAt: string | null;
  readonly reviewedBy: string | null;
  readonly comments: readonly { id: string; authorName: string; content: string; createdAt: string }[];
}

function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]!.toUpperCase()).join('');
}

@Injectable({
  providedIn: 'root',
})
export class EvidenceService {
  private readonly api = inject(ApiService);
  private readonly notifications = inject(NotificationService);

  // Signals reactivos principales
  readonly evidences = signal<readonly EvidenceItem[]>([]);
  readonly loading = signal(false);
  readonly activeFilters = signal<EvidenceFilters>(INITIAL_FILTERS);
  readonly viewMode = signal<EvidenceViewMode>('grid');
  readonly selectedEvidenceId = signal<string | null>(null);

  /** Trae lo que el usuario puede ver: todo, o solo lo suyo. */
  load(): void {
    this.loading.set(true);
    this.api.get<ApiEvidence[]>('/evidence').subscribe({
      next: (list) => {
        this.evidences.set(list.map((e) => this.toItem(e)));
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  // Computeds
  readonly selectedEvidence = computed<EvidenceItem | null>(() => {
    const id = this.selectedEvidenceId();
    if (!id) return null;
    return this.evidences().find((e) => e.id === id) ?? null;
  });

  readonly filteredEvidences = computed<readonly EvidenceItem[]>(() =>
    this.applyFilters(this.evidences(), this.activeFilters()),
  );

  /**
   * Cuántas evidencias hay de cada estado con el resto de filtros aplicados: lo
   * que mostraría cada chip de estado si se eligiera.
   */
  readonly statusCounts = computed<Record<'all' | EvidenceStatus, number>>(() => {
    const list = this.applyFilters(this.evidences(), { ...this.activeFilters(), status: 'all' });
    const counts: Record<'all' | EvidenceStatus, number> = { all: list.length, pending: 0, approved: 0, rejected: 0 };
    for (const item of list) {
      counts[item.status] = (counts[item.status] ?? 0) + 1;
    }
    return counts;
  });

  private applyFilters(list: readonly EvidenceItem[], filters: EvidenceFilters): readonly EvidenceItem[] {
    const search = filters.search.trim().toLowerCase();

    return list.filter((item) => {
      // 1. Filtro de búsqueda textual (título, código, asignación, colaborador o proyecto)
      if (search) {
        const matchesTitle = item.title.toLowerCase().includes(search);
        const matchesCode = item.code.toLowerCase().includes(search);
        const matchesAssignment =
          item.assignmentCode.toLowerCase().includes(search) ||
          item.assignmentTitle.toLowerCase().includes(search);
        const matchesProject = item.projectName.toLowerCase().includes(search);
        const matchesAuthor = item.authorName.toLowerCase().includes(search);
        const matchesDesc = item.description.toLowerCase().includes(search);

        if (
          !matchesTitle &&
          !matchesCode &&
          !matchesAssignment &&
          !matchesProject &&
          !matchesAuthor &&
          !matchesDesc
        ) {
          return false;
        }
      }

      // 2. Filtro por Proyecto
      if (filters.projectId !== 'all' && item.projectId !== filters.projectId) {
        return false;
      }

      // 3. Filtro por Asignación
      if (filters.assignmentId !== 'all' && item.assignmentId !== filters.assignmentId) {
        return false;
      }

      // 4. Filtro por Colaborador
      if (filters.collaboratorId !== 'all' && item.authorId !== filters.collaboratorId) {
        return false;
      }

      // 5. Filtro por Estado
      if (filters.status !== 'all' && item.status !== filters.status) {
        return false;
      }

      // 6. Filtro por Rango de fecha
      if (filters.dateRange !== 'all') {
        const itemDate = new Date(item.capturedAt).getTime();
        const now = new Date().getTime();
        const oneDay = 24 * 60 * 60 * 1000;

        if (filters.dateRange === 'today') {
          if (now - itemDate > oneDay) return false;
        } else if (filters.dateRange === 'this_week') {
          if (now - itemDate > 7 * oneDay) return false;
        } else if (filters.dateRange === 'this_month') {
          if (now - itemDate > 30 * oneDay) return false;
        }
      }

      return true;
    });
  }

  readonly kpis = computed<EvidenceKPIs>(() => {
    const list = this.evidences();
    let pending = 0;
    let approved = 0;
    let rejected = 0;

    for (const item of list) {
      if (item.status === 'pending') pending++;
      else if (item.status === 'approved') approved++;
      else if (item.status === 'rejected') rejected++;
    }

    return {
      total: list.length,
      pending,
      approved,
      rejected,
    };
  });

  readonly hasActiveFilters = computed<boolean>(() => {
    const f = this.activeFilters();
    return (
      f.search.trim().length > 0 ||
      f.projectId !== 'all' ||
      f.assignmentId !== 'all' ||
      f.collaboratorId !== 'all' ||
      f.status !== 'all' ||
      f.dateRange !== 'all'
    );
  });

  // Opciones dinámicas para dropdowns (sg-select)
  readonly projectOptions = computed<readonly SelectOption[]>(() => {
    const items = this.evidences();
    const map = new Map<string, string>();
    for (const item of items) {
      map.set(item.projectId, item.projectName);
    }

    const options: SelectOption[] = [{ value: 'all', label: 'Proyecto: Todos' }];
    for (const [id, name] of map.entries()) {
      options.push({ value: id, label: name });
    }
    return options;
  });

  readonly assignmentOptions = computed<readonly SelectOption[]>(() => {
    const items = this.evidences();
    const selectedProject = this.activeFilters().projectId;
    const map = new Map<string, string>();

    for (const item of items) {
      if (selectedProject === 'all' || item.projectId === selectedProject) {
        map.set(item.assignmentId, `${item.assignmentCode} · ${item.assignmentTitle}`);
      }
    }

    const options: SelectOption[] = [{ value: 'all', label: 'Asignación: Todas' }];
    for (const [id, label] of map.entries()) {
      options.push({ value: id, label });
    }
    return options;
  });

  readonly collaboratorOptions = computed<readonly SelectOption[]>(() => {
    const items = this.evidences();
    const map = new Map<string, string>();
    for (const item of items) {
      map.set(item.authorId, item.authorName);
    }

    const options: SelectOption[] = [{ value: 'all', label: 'Responsable: Todos' }];
    for (const [id, name] of map.entries()) {
      options.push({ value: id, label: name });
    }
    return options;
  });

  readonly statusOptions: readonly SelectOption[] = [
    { value: 'all', label: 'Estado: Todos' },
    { value: 'pending', label: 'Pendientes de revisión' },
    { value: 'approved', label: 'Aprobadas' },
    { value: 'rejected', label: 'Con observaciones' },
  ];

  readonly dateRangeOptions: readonly SelectOption[] = [
    { value: 'all', label: 'Fecha: Todas' },
    { value: 'this_month', label: 'Fecha: Este mes' },
    { value: 'this_week', label: 'Fecha: Esta semana' },
    { value: 'today', label: 'Fecha: Hoy' },
  ];

  setSearch(term: string): void {
    this.activeFilters.update((prev) => ({ ...prev, search: term }));
  }

  setFilter(key: keyof EvidenceFilters, value: string): void {
    this.activeFilters.update((prev) => {
      const next = { ...prev, [key]: value };
      // Si cambia el proyecto, resetear asignación para coherencia
      if (key === 'projectId' && value !== prev.projectId) {
        next.assignmentId = 'all';
      }
      return next;
    });
  }

  resetFilters(): void {
    this.activeFilters.set(INITIAL_FILTERS);
  }

  setViewMode(mode: EvidenceViewMode): void {
    this.viewMode.set(mode);
  }

  selectEvidence(id: string | null): void {
    this.selectedEvidenceId.set(id);
  }

  getEvidenceById(id: string): EvidenceItem | undefined {
    return this.evidences().find((e) => e.id === id || e.code === id);
  }

  approveEvidence({ evidenceId }: ApproveEvidenceDto): void {
    this.act(this.api.post<ApiEvidence>(`/evidence/${evidenceId}/approve`), 'Evidencia aprobada.');
  }

  requestCorrections({ evidenceId, reason, deadline }: RequestCorrectionsDto): void {
    this.act(
      this.api.post<ApiEvidence>(`/evidence/${evidenceId}/corrections`, { reason, dueDate: deadline }),
      'Correcciones solicitadas al usuario.',
    );
  }

  addComment(evidenceId: string, content: string): void {
    this.act(this.api.post<ApiEvidence>(`/evidence/${evidenceId}/comments`, { content }));
  }

  /** La respuesta trae la evidencia al día; los errores los avisa el interceptor. */
  private act(request: Observable<ApiEvidence>, success?: string): void {
    request.subscribe({
      next: (updated) => {
        const item = this.toItem(updated);
        this.evidences.update((list) => list.map((e) => (e.id === item.id ? item : e)));
        if (success) this.notifications.success(success);
      },
      error: () => undefined,
    });
  }

  private toItem(e: ApiEvidence): EvidenceItem {
    const photos = e.photos.map((url) => this.api.resolve(`/${url}`));
    const cover = photos[0] ?? '';
    return {
      id: e.id,
      actions: e.actions,
      code: e.code,
      title: e.title,
      description: e.description ?? 'Sin descripción.',
      status: e.status,
      imageUrl: cover,
      thumbnailUrl: cover,
      photos,
      projectId: e.projectId,
      projectName: e.projectName,
      projectCode: e.projectCode,
      areaName: e.areaName ?? 'Sin área',
      subareaName: e.subareaName ?? undefined,
      assignmentId: e.id,
      assignmentCode: e.code,
      assignmentTitle: e.title,
      authorId: e.authorId,
      authorName: e.authorName,
      authorRole: e.authorRole ?? 'Usuario',
      authorInitials: initials(e.authorName),
      capturedAt: e.capturedAt,
      createdAt: e.createdAt,
      fileSizeBytes: e.fileSizeBytes,
      mimeType: e.mimeType,
      latitude: e.latitude ?? undefined,
      longitude: e.longitude ?? undefined,
      comments: e.comments.map((c) => ({ ...c, authorInitials: initials(c.authorName) })),
      // Una revisión anterior a las últimas fotos ya no dice nada de ellas.
      review:
        e.status !== 'pending' && e.reviewedAt
          ? {
              reviewedBy: e.reviewedBy ?? '',
              reviewedAt: e.reviewedAt,
              status: e.status,
              requestedChanges: e.note ?? undefined,
              deadline: e.deadline ?? undefined,
            }
          : undefined,
    };
  }
}
