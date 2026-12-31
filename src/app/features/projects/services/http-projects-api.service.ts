import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map, type Observable } from 'rxjs';

import { AppConfigService } from '@core/config/services/app-config.service';
import { API_ROUTES } from '@core/http/api-routes';
import { createHttpContext } from '@core/http/http-context.tokens';

import type {
  ArchivedProject,
  CreateProjectInput,
  ProjectFacets,
  ProjectItem,
  ProjectListQuery,
  ProjectPage,
  ProjectStatus,
  ProjectsSummary,
  UpdateProjectInput,
} from '../models/project.model';
import { ProjectsApi } from './projects-api';

/** Proyecto tal como lo devuelve `api-stos`. */
interface ProjectDto {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly client: string;
  readonly owner: string;
  readonly ownerEmail: string | null;
  readonly status: ProjectStatus;
  readonly progress: number;
  readonly progressManual?: boolean;
  readonly progressAuto?: number;
  readonly workDone?: number;
  readonly workTotal?: number;
  readonly startDate: string;
  readonly endDate: string;
  readonly description: string | null;
  readonly actions?: readonly string[];
  readonly tasksTotal?: number;
}

interface ProjectPageDto {
  readonly items: readonly ProjectDto[];
  readonly total: number;
  readonly limit: number;
  readonly offset: number;
}

/**
 * Las altas y ediciones no notifican solos: el formulario muestra el motivo exacto
 * (p. ej. "código duplicado"), que el interceptor reemplazaría por un texto genérico.
 */
const WRITE_CONTEXT = createHttpContext({ silentError: true });

/** Implementación HTTP del puerto de proyectos contra `api-stos` (`/api/projects`). */
@Injectable()
export class HttpProjectsApi extends ProjectsApi {
  private readonly http = inject(HttpClient);
  private readonly config = inject(AppConfigService);

  override list(query: ProjectListQuery): Observable<ProjectPage> {
    return this.http
      .get<ProjectPageDto>(this.url(API_ROUTES.projects.list), { params: toParams(query) })
      .pipe(map((page) => ({ ...page, items: page.items.map(toProject) })));
  }

  override get(id: string): Observable<ProjectItem> {
    return this.http.get<ProjectDto>(this.url(API_ROUTES.projects.detail(id))).pipe(map(toProject));
  }

  override create(input: CreateProjectInput): Observable<ProjectItem> {
    return this.http
      .post<ProjectDto>(this.url(API_ROUTES.projects.list), input, { context: WRITE_CONTEXT })
      .pipe(map(toProject));
  }

  override update(id: string, input: UpdateProjectInput): Observable<ProjectItem> {
    return this.http
      .patch<ProjectDto>(this.url(API_ROUTES.projects.detail(id)), input, { context: WRITE_CONTEXT })
      .pipe(map(toProject));
  }

  override archive(id: string): Observable<ArchivedProject> {
    return this.http.delete<ArchivedProject>(this.url(API_ROUTES.projects.detail(id)));
  }

  override summary(): Observable<ProjectsSummary> {
    return this.http.get<ProjectsSummary>(this.url(API_ROUTES.projects.summary));
  }

  override facets(): Observable<ProjectFacets> {
    return this.http.get<ProjectFacets>(this.url(API_ROUTES.projects.facets));
  }

  private url(path: string): string {
    return this.config.apiUrlFor(path);
  }
}

function toProject(dto: ProjectDto): ProjectItem {
  return {
    id: dto.id,
    code: dto.code,
    name: dto.name,
    client: dto.client,
    owner: dto.owner,
    ownerEmail: dto.ownerEmail ?? undefined,
    status: dto.status,
    progress: dto.progress,
    progressManual: dto.progressManual,
    progressAuto: dto.progressAuto,
    workDone: dto.workDone,
    workTotal: dto.workTotal,
    startDate: dto.startDate,
    endDate: dto.endDate,
    description: dto.description ?? undefined,
    actions: dto.actions,
    tasksTotal: dto.tasksTotal,
  };
}

/** Solo envía los filtros con valor: la API rechaza parámetros vacíos o desconocidos. */
function toParams(query: ProjectListQuery): HttpParams {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    params = params.set(key, String(value));
  }
  return params;
}
