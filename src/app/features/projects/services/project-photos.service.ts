import { Injectable, inject, signal } from '@angular/core';
import { catchError, concatMap, from, map, of, tap, toArray, type Observable } from 'rxjs';

import type { AppError } from '@shared/models/app-error.model';

import type { CreateProjectPhotoDto, ProjectPhoto } from '../models/project.model';
import { projectFileErrorMessage } from '../utils/project-errors.util';
import { dataUrlToBlob } from '../utils/project-photo.util';
import { ProjectPhotosApi } from './project-photos-api';

export interface PhotoUploadFailure {
  readonly fileName: string;
  readonly message: string;
}

export interface PhotoUploadResult {
  readonly uploaded: readonly ProjectPhoto[];
  readonly failed: readonly PhotoUploadFailure[];
}

/**
 * Estado y casos de uso de las fotos de proyecto, que viven en el servidor.
 * Una foto que falla no detiene las demás: se informa cuáles y por qué.
 */
@Injectable({ providedIn: 'root' })
export class ProjectPhotosService {
  private readonly api = inject(ProjectPhotosApi);
  private readonly byProject = signal<Readonly<Record<string, readonly ProjectPhoto[]>>>({});

  /** Fotos ya cargadas del proyecto (más recientes primero) o `undefined` si aún no se pidieron. */
  photosOf(projectId: string): readonly ProjectPhoto[] | undefined {
    return this.byProject()[projectId];
  }

  load(projectId: string): Observable<readonly ProjectPhoto[]> {
    return this.api.list(projectId).pipe(
      // El servidor las entrega de más antigua a más reciente; la galería muestra lo nuevo primero.
      map((photos) => [...photos].reverse()),
      tap((photos) => this.set(projectId, photos)),
    );
  }

  /** Sube una a una (con la galería actualizándose a medida que terminan). Nunca falla: informa. */
  upload(projectId: string, photos: readonly CreateProjectPhotoDto[]): Observable<PhotoUploadResult> {
    return from(photos).pipe(
      concatMap((dto, index) => {
        const fileName = dto.fileName?.trim() || `foto-${index + 1}.jpg`;
        return this.api
          .upload(projectId, {
            file: dataUrlToBlob(dto.imageUrl),
            fileName,
            area: dto.area,
            caption: dto.caption,
          })
          .pipe(
            tap((photo) => this.set(projectId, [photo, ...(this.byProject()[projectId] ?? [])])),
            map((photo) => ({ photo }) as const),
            catchError((error: AppError) =>
              of({ failure: { fileName, message: projectFileErrorMessage(error) } as PhotoUploadFailure }),
            ),
          );
      }),
      toArray(),
      map((results) => ({
        uploaded: results.flatMap((r) => ('photo' in r ? [r.photo] : [])),
        failed: results.flatMap((r) => ('failure' in r ? [r.failure] : [])),
      })),
    );
  }

  remove(projectId: string, photoId: string): Observable<void> {
    return this.api.remove(projectId, photoId).pipe(
      tap(() => this.set(projectId, (this.byProject()[projectId] ?? []).filter((p) => p.id !== photoId))),
    );
  }

  private set(projectId: string, photos: readonly ProjectPhoto[]): void {
    this.byProject.update((all) => ({ ...all, [projectId]: photos }));
  }
}
