import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { AppConfigService } from '@core/config/services/app-config.service';

import { AreasService } from './areas.service';

const area = (id: string, name: string, parentId: string | null = null) => ({
  id,
  projectId: 'p-1',
  parentId,
  name,
  description: null,
  createdAt: '',
  updatedAt: '',
  photosCount: 0,
});

describe('AreasService', () => {
  let service: AreasService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AppConfigService, useValue: { apiUrlFor: (path: string) => path } },
      ],
    });
    service = TestBed.inject(AreasService);
    http = TestBed.inject(HttpTestingController);

    service.load('p-1').subscribe();
    http.expectOne('/projects/p-1/areas').flush([area('a', 'Torre'), area('s', 'Lobby', 'a')]);
  });

  it('arma la jerarquía, los KPIs y las opciones', () => {
    expect(service.getHierarchyByProject('p-1')[0].subareas).toHaveLength(1);
    expect(service.getSummaryKPIs('p-1')).toEqual({ totalAreas: 1, totalSubareas: 1, totalStructures: 2 });
    expect(service.optionsOf('p-1')).toContainEqual({ value: 's', label: 'Torre › Lobby' });
  });

  it('crea, edita y elimina contra la API', () => {
    service.createArea({ projectId: 'p-1', name: 'Sótano' }).subscribe();
    const post = http.expectOne('/projects/p-1/areas');
    expect(post.request.body).toEqual({ name: 'Sótano' });
    post.flush(area('b', 'Sótano'));

    service.updateArea('p-1', 'b', { name: 'Sótano 1' }).subscribe();
    http.expectOne('/projects/p-1/areas/b').flush(area('b', 'Sótano 1'));
    expect(service.getAreaById('b')?.name).toBe('Sótano 1');

    service.deleteArea('p-1', 'b').subscribe();
    http.expectOne('/projects/p-1/areas/b').flush(null);
    expect(service.getAreaById('b')).toBeUndefined();
  });

  it('pone y quita la imagen del área', () => {
    const image = new Blob(['x'], { type: 'image/webp' });
    service.setImage('p-1', 's', image).subscribe();
    const put = http.expectOne('/projects/p-1/areas/s/image');
    expect(put.request.method).toBe('PUT');
    expect((put.request.body as FormData).get('file')).toBeInstanceOf(Blob);
    put.flush({ ...area('s', 'Lobby', 'a'), imageUrl: 'files/f-1/content' });
    expect(service.getAreaById('s')?.imageUrl).toBe('files/f-1/content');

    service.removeImage('p-1', 's').subscribe();
    const remove = http.expectOne('/projects/p-1/areas/s/image');
    expect(remove.request.method).toBe('DELETE');
    remove.flush({ ...area('s', 'Lobby', 'a'), imageUrl: null });
    expect(service.getAreaById('s')?.imageUrl).toBeNull();
  });

  it('bloquea el borrado de un área con subáreas', () => {
    expect(service.checkDependencies('a')).toMatchObject({ canDelete: false, subareasCount: 1 });
    expect(service.checkDependencies('s').canDelete).toBe(true);
  });
});
