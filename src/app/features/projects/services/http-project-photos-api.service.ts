import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map, type Observable } from 'rxjs';

import { AppConfigService } from '@core/config/services/app-config.service';
import { API_ROUTES } from '@core/http/api-routes';
import { createHttpContext } from '@core/http/http-context.tokens';

import type { ProjectPhoto } from '../models/project.model';
import { toProjectPhoto, type PhotoFileDto } from '../utils/project-photo.util';
import { ProjectPhotosApi, type PhotoUpload } from './project-photos-api';

const SILENT = createHttpContext({ silentError: true });

/** Implementación HTTP de las fotos de proyecto contra `api-stos`. */
@Injectable()
export class HttpProjectPhotosApi extends ProjectPhotosApi {
  private readonly http = inject(HttpClient);
  private readonly config = inject(AppConfigService);

  override list(projectId: string): Observable<readonly ProjectPhoto[]> {
    return this.http
      .get<PhotoFileDto[]>(this.url(API_ROUTES.projects.photos(projectId)))
      .pipe(map((files) => files.map((file) => this.toPhoto(file))));
  }

  override upload(projectId: string, photo: PhotoUpload): Observable<ProjectPhoto> {
    const body = new FormData();
    if (photo.areaId) body.append('areaId', photo.areaId);
    if (photo.caption?.trim()) body.append('caption', photo.caption.trim());
    // El archivo va al final: así el servidor ya conoce los campos de texto al recibirlo.
    body.append('files', photo.file, photo.fileName);

    return this.http
      .post<PhotoFileDto[]>(this.url(API_ROUTES.projects.photos(projectId)), body, { context: SILENT })
      .pipe(map(([file]) => this.toPhoto(file)));
  }

  override move(projectId: string, photoId: string, areaId: string | null): Observable<ProjectPhoto> {
    return this.http
      .patch<PhotoFileDto>(this.url(API_ROUTES.projects.photo(projectId, photoId)), { areaId }, { context: SILENT })
      .pipe(map((file) => this.toPhoto(file)));
  }

  override remove(projectId: string, photoId: string): Observable<void> {
    return this.http.delete<void>(this.url(API_ROUTES.projects.photo(projectId, photoId)), { context: SILENT });
  }

  private toPhoto(file: PhotoFileDto): ProjectPhoto {
    return toProjectPhoto(file, (path) => this.url(path));
  }

  private url(path: string): string {
    return this.config.apiUrlFor(path);
  }
}
