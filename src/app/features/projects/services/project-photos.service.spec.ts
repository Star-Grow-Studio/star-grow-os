import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { createAppError } from '@shared/models/app-error.model';

import { ProjectPhotosApi } from './project-photos-api';
import { ProjectPhotosService } from './project-photos.service';
import { FakePhotosApi } from './testing/projects-testing';

const DATA_URL = `data:image/jpeg;base64,${btoa('contenido')}`;
const dto = (fileName: string, areaId = 'area-1') => ({ areaId, imageUrl: DATA_URL, fileName });

describe('ProjectPhotosService', () => {
  let api: FakePhotosApi;
  let service: ProjectPhotosService;

  beforeEach(() => {
    api = new FakePhotosApi();
    TestBed.configureTestingModule({ providers: [{ provide: ProjectPhotosApi, useValue: api }] });
    service = TestBed.inject(ProjectPhotosService);
  });

  it('no tiene fotos hasta que se piden y luego las muestra de más reciente a más antigua', () => {
    expect(service.photosOf('p-1')).toBeUndefined();
    api.stored = [
      { id: 'a', code: 'A', area: 'x', date: '', imageUrl: '' },
      { id: 'b', code: 'B', area: 'x', date: '', imageUrl: '' },
    ];
    service.load('p-1').subscribe();

    expect(service.photosOf('p-1')?.map((p) => p.id)).toEqual(['b', 'a']);
    expect(service.photosOf('p-2')).toBeUndefined();
  });

  it('sube convirtiendo la data URL en un archivo real y deja la nueva primero', () => {
    let result: unknown;
    service.upload('p-1', [dto('uno.jpg'), dto('dos.jpg')]).subscribe((r) => (result = r));

    expect(api.uploads).toHaveLength(2);
    expect(api.uploads[0].photo.file.type).toBe('image/jpeg');
    expect(api.uploads[0].photo.file.size).toBe(9);
    expect(api.uploads[0].photo).toMatchObject({ fileName: 'uno.jpg', areaId: 'area-1' });
    expect(service.photosOf('p-1')?.map((p) => p.fileName)).toEqual(['dos.jpg', 'uno.jpg']);
    expect(result).toMatchObject({ failed: [] });
  });

  it('una foto que falla no detiene las demás y se informa el motivo del servidor', () => {
    api.failFiles.set(
      'malo.jpg',
      createAppError({ kind: 'client', userMessage: 'genérico', technicalMessage: 'no es un formato admitido' }),
    );
    let result: { uploaded: unknown[]; failed: { fileName: string; message: string }[] } | undefined;
    service.upload('p-1', [dto('a.jpg'), dto('malo.jpg'), dto('c.jpg')]).subscribe((r) => (result = r as typeof result));

    expect(result?.uploaded).toHaveLength(2);
    expect(result?.failed).toEqual([{ fileName: 'malo.jpg', message: 'no es un formato admitido' }]);
    expect(service.photosOf('p-1')?.map((p) => p.fileName)).toEqual(['c.jpg', 'a.jpg']);
  });

  it('usa el mensaje normalizado cuando el error no trae detalle del servidor', () => {
    api.failFiles.set('x.jpg', createAppError({ kind: 'network', userMessage: 'Sin conexión' }));
    let message = '';
    service.upload('p-1', [dto('x.jpg')]).subscribe((r) => (message = r.failed[0].message));
    expect(message).toBe('Sin conexión');
  });

  it('elimina la foto del estado solo cuando el servidor confirma', () => {
    service.upload('p-1', [dto('a.jpg'), dto('b.jpg')]).subscribe();
    const id = service.photosOf('p-1')![0].id;

    service.remove('p-1', id).subscribe();

    expect(api.removed).toEqual([id]);
    expect(service.photosOf('p-1')?.map((p) => p.id)).not.toContain(id);
    expect(service.photosOf('p-1')).toHaveLength(1);
  });
});
