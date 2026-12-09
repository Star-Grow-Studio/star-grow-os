import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { APP_CONFIG } from '@core/config/services/app-config.service';
import { SILENT_ERROR } from '@core/http/http-context.tokens';
import { environment } from '@env/environment';

import { HttpProjectPhotosApi } from './http-project-photos-api.service';

const BASE = 'http://api.test/api';
const FILE = {
  id: '3f9a1c2e-0000-4000-8000-000000000000',
  fileName: 'a.png',
  sizeBytes: 2048,
  metadata: { area: 'Fachada' },
  createdAt: '2026-12-06T17:11:00.000Z',
  url: 'files/3f9a1c2e-0000-4000-8000-000000000000/content?exp=1&sig=ab',
};

describe('HttpProjectPhotosApi', () => {
  let api: HttpProjectPhotosApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        HttpProjectPhotosApi,
        { provide: APP_CONFIG, useValue: { ...environment, apiUrl: BASE } },
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    api = TestBed.inject(HttpProjectPhotosApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista y arma la URL absoluta de cada imagen a partir de la ruta firmada', () => {
    let photos: readonly { imageUrl: string; area: string; code: string }[] = [];
    api.list('p 1').subscribe((r) => (photos = r));
    http.expectOne(`${BASE}/projects/p%201/photos`).flush([FILE]);

    expect(photos[0]).toMatchObject({ area: 'Fachada', code: 'FOT-3F9A', imageUrl: `${BASE}/${FILE.url}` });
  });

  it('sube como multipart (campos y luego el archivo) y silencia el aviso automático', () => {
    let created: { id: string } | undefined;
    api
      .upload('p-1', { file: new Blob(['x'], { type: 'image/png' }), fileName: 'a.png', areaId: 'area-1', caption: '' })
      .subscribe((r) => (created = r));

    const req = http.expectOne(`${BASE}/projects/p-1/photos`);
    expect(req.request.method).toBe('POST');
    expect(req.request.context.get(SILENT_ERROR)).toBe(true);
    const body = req.request.body as FormData;
    expect(body.get('areaId')).toBe('area-1');
    expect(body.has('caption')).toBe(false);
    expect((body.get('files') as File).name).toBe('a.png');
    expect([...body.keys()].at(-1)).toBe('files');
    req.flush([FILE]);

    expect(created?.id).toBe(FILE.id);
  });

  it('elimina con DELETE, sin aviso automático', () => {
    api.remove('p-1', 'f-1').subscribe();
    const req = http.expectOne(`${BASE}/projects/p-1/photos/f-1`);
    expect(req.request.method).toBe('DELETE');
    expect(req.request.context.get(SILENT_ERROR)).toBe(true);
    req.flush(null);
  });
});
