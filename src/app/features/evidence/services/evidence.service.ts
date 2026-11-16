import { Injectable, computed, inject, signal } from '@angular/core';
import { StorageService } from '@core/storage/services/storage.service';
import { NotificationService } from '@core/notifications/services/notification.service';
import type { SelectOption } from '@shared/components/select/select.component';
import type {
  ApproveEvidenceDto,
  CreateEvidenceDto,
  EvidenceComment,
  EvidenceFilters,
  EvidenceItem,
  EvidenceKPIs,
  EvidenceStatus,
  EvidenceViewMode,
  RequestCorrectionsDto,
} from '../models/evidence.model';
import { INITIAL_EVIDENCES } from '../models/evidence-seed.data';

const STORAGE_KEY_EVIDENCES = 'opera_evidences_data_v1';
const STORAGE_KEY_VIEW_MODE = 'opera_evidences_view_mode';

const INITIAL_FILTERS: EvidenceFilters = {
  search: '',
  projectId: 'all',
  assignmentId: 'all',
  collaboratorId: 'all',
  status: 'all',
  dateRange: 'all',
};

@Injectable({
  providedIn: 'root',
})
export class EvidenceService {
  private readonly storageService?: StorageService;
  private readonly notificationService?: NotificationService;

  // Signals reactivos principales
  readonly evidences = signal<readonly EvidenceItem[]>([]);
  readonly activeFilters = signal<EvidenceFilters>(INITIAL_FILTERS);
  readonly viewMode = signal<EvidenceViewMode>('grid');
  readonly selectedEvidenceId = signal<string | null>(null);

  // Computeds
  readonly selectedEvidence = computed<EvidenceItem | null>(() => {
    const id = this.selectedEvidenceId();
    if (!id) return null;
    return this.evidences().find((e) => e.id === id) ?? null;
  });

  readonly filteredEvidences = computed<readonly EvidenceItem[]>(() => {
    const list = this.evidences();
    const filters = this.activeFilters();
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
  });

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

  constructor(storageService?: StorageService, notificationService?: NotificationService) {
    if (storageService) {
      this.storageService = storageService;
    } else {
      try {
        this.storageService = inject(StorageService);
      } catch {
        this.storageService = undefined;
      }
    }

    if (notificationService) {
      this.notificationService = notificationService;
    } else {
      try {
        this.notificationService = inject(NotificationService);
      } catch {
        this.notificationService = undefined;
      }
    }

    this.loadInitialData();
  }

  private loadInitialData(): void {
    const saved = this.storageService?.read<readonly EvidenceItem[]>(STORAGE_KEY_EVIDENCES);
    if (saved && Array.isArray(saved) && saved.length > 0) {
      const enriched = saved.map((item) => {
        const foundSeed = INITIAL_EVIDENCES.find((s) => s.id === item.id);
        const photos = item.photos && item.photos.length > 0 ? item.photos : foundSeed?.photos ?? [item.imageUrl];
        return { ...item, photos };
      });
      this.evidences.set(enriched);
    } else {
      this.evidences.set(INITIAL_EVIDENCES);
      this.persist();
    }

    const savedMode = this.storageService?.read<EvidenceViewMode>(STORAGE_KEY_VIEW_MODE);
    if (savedMode === 'grid' || savedMode === 'list') {
      this.viewMode.set(savedMode);
    }
  }

  private persist(): void {
    this.storageService?.write(STORAGE_KEY_EVIDENCES, this.evidences());
  }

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
    this.storageService?.write(STORAGE_KEY_VIEW_MODE, mode);
  }

  selectEvidence(id: string | null): void {
    this.selectedEvidenceId.set(id);
  }

  getEvidenceById(id: string): EvidenceItem | undefined {
    return this.evidences().find((e) => e.id === id || e.code === id);
  }

  approveEvidence(dto: ApproveEvidenceDto): boolean {
    const found = this.evidences().find((e) => e.id === dto.evidenceId);
    if (!found) return false;

    const reviewer = dto.reviewerName || 'Supervisión Técnica';
    const nowIso = new Date().toISOString();

    const newComment: EvidenceComment | null = dto.note
      ? {
          id: `c-${Date.now()}`,
          authorName: reviewer,
          authorInitials: reviewer
            .split(' ')
            .map((w) => w[0])
            .slice(0, 2)
            .join('')
            .toUpperCase(),
          authorRole: 'Supervisión técnica',
          content: dto.note,
          createdAt: nowIso,
        }
      : null;

    const updated: EvidenceItem = {
      ...found,
      status: 'approved',
      comments: newComment ? [...found.comments, newComment] : found.comments,
      review: {
        reviewedBy: reviewer,
        reviewedAt: nowIso,
        status: 'approved',
        note: dto.note,
      },
    };

    this.evidences.update((list) => list.map((item) => (item.id === updated.id ? updated : item)));
    this.persist();
    this.notificationService?.success(`Evidencia ${found.code} aprobada exitosamente.`);
    return true;
  }

  requestCorrections(dto: RequestCorrectionsDto): boolean {
    const found = this.evidences().find((e) => e.id === dto.evidenceId);
    if (!found) return false;

    const reviewer = dto.reviewerName || 'Supervisión Técnica';
    const nowIso = new Date().toISOString();

    const newComment: EvidenceComment = {
      id: `c-${Date.now()}`,
      authorName: reviewer,
      authorInitials: reviewer
        .split(' ')
        .map((w) => w[0])
        .slice(0, 2)
        .join('')
        .toUpperCase(),
      authorRole: 'Supervisión técnica',
      content: `[Corrección requerida]: ${dto.reason}${dto.deadline ? ` (Plazo: ${dto.deadline})` : ''}`,
      createdAt: nowIso,
    };

    const updated: EvidenceItem = {
      ...found,
      status: 'rejected',
      comments: [...found.comments, newComment],
      review: {
        reviewedBy: reviewer,
        reviewedAt: nowIso,
        status: 'rejected',
        requestedChanges: dto.reason,
        deadline: dto.deadline,
      },
    };

    this.evidences.update((list) => list.map((item) => (item.id === updated.id ? updated : item)));
    this.persist();
    this.notificationService?.warning(
      `Se han solicitado correcciones para la evidencia ${found.code}.`
    );
    return true;
  }

  addComment(
    evidenceId: string,
    authorName: string,
    authorInitials: string,
    content: string
  ): boolean {
    const trimmed = content.trim();
    if (!trimmed) return false;

    const found = this.evidences().find((e) => e.id === evidenceId);
    if (!found) return false;

    const newComment: EvidenceComment = {
      id: `c-${Date.now()}`,
      authorName,
      authorInitials,
      content: trimmed,
      createdAt: new Date().toISOString(),
    };

    const updated: EvidenceItem = {
      ...found,
      comments: [...found.comments, newComment],
    };

    this.evidences.update((list) => list.map((item) => (item.id === updated.id ? updated : item)));
    this.persist();
    return true;
  }

  createEvidence(dto: CreateEvidenceDto): EvidenceItem {
    const nextNum = this.evidences().length + 1;
    const code = `FOT-${String(nextNum).padStart(3, '0')}`;
    const id = `evid-${Date.now()}`;
    const nowIso = new Date().toISOString();

    // Imagen por defecto o cargada
    const imageUrl = dto.imageDataUrl || `/assets/images/evidence/evidence-${((nextNum - 1) % 6) + 1}.png`;

    const newEvidence: EvidenceItem = {
      id,
      code,
      title: dto.title.trim(),
      description: dto.description.trim(),
      status: 'pending',
      imageUrl,
      thumbnailUrl: imageUrl,
      photos: [imageUrl],
      projectId: dto.projectId,
      projectName: this.getProjectNameById(dto.projectId),
      projectCode: `P-${1000 + nextNum}`,
      areaName: 'Área General de Obra',
      assignmentId: dto.assignmentId,
      assignmentCode: `A-${200 + nextNum}`,
      assignmentTitle: 'Inspección técnica general',
      authorId: 'user-current',
      authorName: 'Usuario en obra',
      authorRole: 'Supervisión de campo',
      authorInitials: 'UO',
      capturedAt: nowIso,
      createdAt: nowIso,
      fileSizeBytes: 2048000,
      mimeType: 'image/jpeg',
      latitude: dto.latitude || 10.9685,
      longitude: dto.longitude || -74.7813,
      comments: [
        {
          id: `c-${Date.now()}`,
          authorName: 'Usuario en obra',
          authorInitials: 'UO',
          authorRole: 'Supervisión de campo',
          content: dto.description.trim() || 'Fotografía capturada en obra.',
          createdAt: nowIso,
        },
      ],
    };

    this.evidences.update((list) => [newEvidence, ...list]);
    this.persist();
    this.notificationService?.success(`Fotografía ${code} guardada en biblioteca.`);
    return newEvidence;
  }

  deleteEvidence(id: string): boolean {
    const found = this.evidences().find((e) => e.id === id);
    if (!found) return false;

    this.evidences.update((list) => list.filter((e) => e.id !== id));
    this.persist();
    this.notificationService?.success(`Evidencia eliminada correctamente.`);
    return true;
  }

  private getProjectNameById(projectId: string): string {
    const opt = this.projectOptions().find((p) => p.value === projectId);
    return opt ? opt.label : 'Proyecto de obra';
  }
}
