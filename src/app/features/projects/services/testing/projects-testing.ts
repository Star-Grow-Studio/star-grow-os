import { Observable, of, throwError } from 'rxjs';

import { createAppError, type AppError } from '@shared/models/app-error.model';

import type {
  ArchivedProject,
  CreateProjectInput,
  ProjectFacets,
  ProjectItem,
  ProjectListQuery,
  ProjectPage,
  ProjectsSummary,
  UpdateProjectInput,
} from '../../models/project.model';
import type { ProjectPhoto } from '../../models/project.model';
import { ProjectPhotosApi, type PhotoUpload } from '../project-photos-api';
import { ProjectsApi } from '../projects-api';

/** Almacenamiento en memoria para los tests (sustituye a `StorageService`). */
export class MemoryStorage {
  readonly data = new Map<string, unknown>();

  read<T>(key: string): T | null {
    return (this.data.has(key) ? this.data.get(key) : null) as T | null;
  }

  write<T>(key: string, value: T): void {
    this.data.set(key, structuredClone(value));
  }

  remove(key: string): void {
    this.data.delete(key);
  }
}

export function makeProject(overrides: Partial<ProjectItem> = {}): ProjectItem {
  return {
    id: 'p-1',
    code: 'P-1',
    name: 'Proyecto',
    client: 'Cliente',
    owner: 'Responsable',
    status: 'in_progress',
    progress: 0,
    startDate: '2026-10-02',
    endDate: '2026-11-30',
    ...overrides,
  };
}

export function appError(kind: AppError['kind']): AppError {
  return createAppError({ kind, userMessage: kind });
}

/**
 * `ProjectsApi` controlable: guarda las llamadas recibidas y responde con lo que el test
 * haya preparado en `items` o fuerce con `failWith`.
 */
export class FakeProjectsApi extends ProjectsApi {
  items: ProjectItem[] = [];
  failWith: AppError | null = null;
  listCalls: ProjectListQuery[] = [];
  summaryCalls = 0;
  facetsCalls = 0;

  override list(query: ProjectListQuery): Observable<ProjectPage> {
    this.listCalls.push(query);
    if (this.failWith) return throwError(() => this.failWith);
    return of({ items: this.items, total: this.items.length, limit: query.limit, offset: query.offset });
  }

  override get(id: string): Observable<ProjectItem> {
    const found = this.items.find((p) => p.id === id);
    return found ? of(found) : throwError(() => appError('not-found'));
  }

  override create(input: CreateProjectInput): Observable<ProjectItem> {
    if (this.failWith) return throwError(() => this.failWith);
    const created = makeProject({ id: 'p-new', ...input, description: input.description });
    this.items = [created, ...this.items];
    return of(created);
  }

  override update(id: string, input: UpdateProjectInput): Observable<ProjectItem> {
    if (this.failWith) return throwError(() => this.failWith);
    const { description, ownerEmail, ...rest } = input;
    const next: ProjectItem = {
      ...this.items.find((p) => p.id === id)!,
      ...rest,
      ...(description === undefined ? {} : { description: description ?? undefined }),
      ...(ownerEmail === undefined ? {} : { ownerEmail: ownerEmail ?? undefined }),
    };
    this.items = this.items.map((p) => (p.id === id ? next : p));
    return of(next);
  }

  override archive(id: string): Observable<ArchivedProject> {
    if (this.failWith) return throwError(() => this.failWith);
    this.items = this.items.filter((p) => p.id !== id);
    return of({ id, archivedAt: '2026-12-06T00:00:00.000Z' });
  }

  override summary(): Observable<ProjectsSummary> {
    this.summaryCalls += 1;
    const total = this.items.length;
    return of({
      total,
      completed: 0,
      completedPercentage: 0,
      attention: 0,
      byStatus: { in_progress: total, completed: 0, not_started: 0, cancelled: 0 },
    });
  }

  override facets(): Observable<ProjectFacets> {
    this.facetsCalls += 1;
    return of({
      clients: [...new Set(this.items.map((p) => p.client))],
      owners: [...new Set(this.items.map((p) => p.owner))],
    });
  }
}

/**
 * `ProjectPhotosApi` controlable: guarda las subidas recibidas y permite hacer fallar las
 * de ciertos archivos con `failFiles` (nombre → error).
 */
export class FakePhotosApi extends ProjectPhotosApi {
  stored: ProjectPhoto[] = [];
  uploads: { projectId: string; photo: PhotoUpload }[] = [];
  removed: string[] = [];
  failFiles = new Map<string, AppError>();
  failList: AppError | null = null;
  failRemove: AppError | null = null;
  private seq = 0;

  override list(): Observable<readonly ProjectPhoto[]> {
    return this.failList ? throwError(() => this.failList) : of(this.stored);
  }

  override upload(projectId: string, photo: PhotoUpload): Observable<ProjectPhoto> {
    this.uploads.push({ projectId, photo });
    const failure = this.failFiles.get(photo.fileName);
    if (failure) return throwError(() => failure);
    this.seq += 1;
    const created: ProjectPhoto = {
      id: `ph-${this.seq}`,
      code: `FOT-${this.seq}`,
      areaId: photo.areaId,
      area: 'Área general',
      date: '',
      imageUrl: `http://files/${this.seq}`,
      fileName: photo.fileName,
    };
    this.stored = [...this.stored, created];
    return of(created);
  }

  readonly moved: { photoId: string; areaId: string | null }[] = [];

  override move(_projectId: string, photoId: string, areaId: string | null): Observable<ProjectPhoto> {
    this.moved.push({ photoId, areaId });
    const photo = this.stored.find((p) => p.id === photoId)!;
    return of({ ...photo, areaId: areaId ?? undefined });
  }

  override remove(_projectId: string, photoId: string): Observable<void> {
    if (this.failRemove) return throwError(() => this.failRemove);
    this.removed.push(photoId);
    this.stored = this.stored.filter((p) => p.id !== photoId);
    return of(undefined);
  }
}
