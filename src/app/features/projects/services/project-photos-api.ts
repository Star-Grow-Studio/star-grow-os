import type { Observable } from 'rxjs';

import type { ProjectPhoto } from '../models/project.model';

/** Una foto lista para subir. */
export interface PhotoUpload {
  readonly file: Blob;
  readonly fileName: string;
  readonly areaId?: string;
  readonly caption?: string;
}

/**
 * Puerto de las fotos de un proyecto (`/projects/:id/photos`, módulo genérico de archivos
 * de `api-stos`). Los errores llegan como `AppError`; la subida y el borrado no notifican
 * solos para que quien los llama explique el motivo exacto.
 */
export abstract class ProjectPhotosApi {
  /** Más antiguas primero. */
  abstract list(projectId: string): Observable<readonly ProjectPhoto[]>;
  abstract upload(projectId: string, photo: PhotoUpload): Observable<ProjectPhoto>;
  /** `null` deja la foto sin área. */
  abstract move(projectId: string, photoId: string, areaId: string | null): Observable<ProjectPhoto>;
  abstract remove(projectId: string, photoId: string): Observable<void>;
}
