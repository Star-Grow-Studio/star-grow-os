import type { Observable } from 'rxjs';

import type {
  ArchivedProject,
  CreateProjectInput,
  ProjectFacets,
  ProjectItem,
  ProjectListQuery,
  ProjectPage,
  ProjectsSummary,
  UpdateProjectInput,
} from '../models/project.model';

/**
 * Puerto del CRUD de proyectos (`/projects`).
 *
 * Se usa como token de DI: `HttpProjectsApi` habla con `api-stos` y `MockProjectsApi`
 * trabaja en memoria. Los errores llegan como `AppError`.
 */
export abstract class ProjectsApi {
  abstract list(query: ProjectListQuery): Observable<ProjectPage>;
  abstract get(id: string): Observable<ProjectItem>;
  abstract create(input: CreateProjectInput): Observable<ProjectItem>;
  abstract update(id: string, input: UpdateProjectInput): Observable<ProjectItem>;
  /** "Eliminar" = archivar: el proyecto deja de listarse pero conserva su historial. */
  abstract archive(id: string): Observable<ArchivedProject>;
  abstract summary(): Observable<ProjectsSummary>;
  abstract facets(): Observable<ProjectFacets>;
}
