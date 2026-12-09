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

/** Avance de la subida en curso (o resultado con errores pendiente de leer). */
export interface PhotoUploadProgress {
  readonly total: number;
  readonly done: number;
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

  private readonly progress = signal<Readonly<Record<string, PhotoUploadProgress>>>({});

  progressOf(projectId: string): PhotoUploadProgress | undefined {
    return this.progress()[projectId];
  }

  dismissProgress(projectId: string): void {
    this.progress.update(({ [projectId]: _done, ...rest }) => rest);
  }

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
    this.track(projectId, (p) => ({ total: p.total + photos.length }));
    return from(photos).pipe(
      concatMap((dto, index) => {
        const fileName = dto.fileName?.trim() || `foto-${index + 1}.jpg`;
        return this.api
          .upload(projectId, {
            file: dataUrlToBlob(dto.imageUrl),
            fileName,
            areaId: dto.areaId,
            caption: dto.caption,
          })
          .pipe(
            tap(() => this.track(projectId, (p) => ({ done: p.done + 1 }))),
            tap((photo) => this.set(projectId, [photo, ...(this.byProject()[projectId] ?? [])])),
            map((photo) => ({ photo }) as const),
            catchError((error: AppError) => {
              const failure: PhotoUploadFailure = { fileName, message: projectFileErrorMessage(error) };
              this.track(projectId, (p) => ({ done: p.done + 1, failed: [...p.failed, failure] }));
              return of({ failure });
            }),
          );
      }),
      toArray(),
      // Sin errores el aviso se retira solo; con errores queda hasta que se cierre.
      tap(() => {
        const p = this.progressOf(projectId);
        if (p && p.done >= p.total && !p.failed.length) this.dismissProgress(projectId);
      }),
      map((results) => ({
        uploaded: results.flatMap((r) => ('photo' in r ? [r.photo] : [])),
        failed: results.flatMap((r) => ('failure' in r ? [r.failure] : [])),
      })),
    );
  }

  move(projectId: string, photoId: string, areaId: string | null): Observable<ProjectPhoto> {
    return this.api.move(projectId, photoId, areaId).pipe(
      tap((moved) =>
        this.set(projectId, (this.byProject()[projectId] ?? []).map((p) => (p.id === photoId ? moved : p))),
      ),
    );
  }

  remove(projectId: string, photoId: string): Observable<void> {
    return this.api.remove(projectId, photoId).pipe(
      tap(() => this.set(projectId, (this.byProject()[projectId] ?? []).filter((p) => p.id !== photoId))),
    );
  }

  private track(projectId: string, change: (current: PhotoUploadProgress) => Partial<PhotoUploadProgress>): void {
    this.progress.update((all) => {
      const current = all[projectId] ?? { total: 0, done: 0, failed: [] };
      return { ...all, [projectId]: { ...current, ...change(current) } };
    });
  }

  private set(projectId: string, photos: readonly ProjectPhoto[]): void {
    this.byProject.update((all) => ({ ...all, [projectId]: photos }));
  }
}
