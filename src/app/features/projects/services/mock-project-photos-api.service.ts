import { Injectable } from '@angular/core';
import { of, type Observable } from 'rxjs';

import type { ProjectPhoto } from '../models/project.model';
import { formatFileSize, formatPhotoDate, photoCode } from '../utils/project-photo.util';
import { ProjectPhotosApi, type PhotoUpload } from './project-photos-api';

/** Fotos en memoria (`useMockProjects`): se pierden al recargar, a diferencia de la API real. */
@Injectable()
export class MockProjectPhotosApi extends ProjectPhotosApi {
  private readonly byProject = new Map<string, ProjectPhoto[]>();
  private sequence = 0;

  override list(projectId: string): Observable<readonly ProjectPhoto[]> {
    return of([...(this.byProject.get(projectId) ?? [])]);
  }

  override upload(projectId: string, photo: PhotoUpload): Observable<ProjectPhoto> {
    this.sequence += 1;
    const id = `00000000-0000-4000-8000-${String(this.sequence).padStart(12, '0')}`;
    const created: ProjectPhoto = {
      id,
      code: photoCode(`${this.sequence.toString(16).padStart(4, '0')}${id}`),
      areaId: photo.areaId,
      area: 'Área general',
      date: formatPhotoDate(new Date().toISOString()),
      imageUrl: URL.createObjectURL(photo.file),
      caption: photo.caption?.trim() || undefined,
      fileName: photo.fileName,
      sizeLabel: formatFileSize(photo.file.size),
    };
    this.byProject.set(projectId, [...(this.byProject.get(projectId) ?? []), created]);
    return of(created);
  }

  override move(projectId: string, photoId: string, areaId: string | null): Observable<ProjectPhoto> {
    const photos = (this.byProject.get(projectId) ?? []).map((p) =>
      p.id === photoId ? { ...p, areaId: areaId ?? undefined } : p,
    );
    this.byProject.set(projectId, photos);
    return of(photos.find((p) => p.id === photoId)!);
  }

  override remove(projectId: string, photoId: string): Observable<void> {
    this.byProject.set(projectId, (this.byProject.get(projectId) ?? []).filter((p) => p.id !== photoId));
    return of(undefined);
  }
}
