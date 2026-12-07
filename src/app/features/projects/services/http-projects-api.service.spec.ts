import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { APP_CONFIG } from '@core/config/services/app-config.service';
import { SILENT_ERROR } from '@core/http/http-context.tokens';
import { environment } from '@env/environment';

import { HttpProjectsApi } from './http-projects-api.service';

const BASE = 'http://api.test/api';

const DTO = {
  id: 'u-1',
  code: 'P-1',
  name: 'Proyecto',
  client: 'Cliente',
  owner: 'Responsable',
  ownerEmail: null,
  status: 'in_progress',
  progress: 10,
  startDate: '2026-10-02',
  endDate: '2026-11-30',
  description: null,
};

describe('HttpProjectsApi', () => {
  let api: HttpProjectsApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        HttpProjectsApi,
        { provide: APP_CONFIG, useValue: { ...environment, apiUrl: BASE } },
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    api = TestBed.inject(HttpProjectsApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista enviando solo los filtros con valor', () => {
    let total = -1;
    api
      .list({
        search: 'torre',
        status: undefined,
        client: '',
        sortBy: 'name',
        sortDir: 'asc',
        limit: 20,
        offset: 40,
      })
      .subscribe((page) => (total = page.total));

    const req = http.expectOne((r) => r.url === `${BASE}/projects`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys().sort()).toEqual(['limit', 'offset', 'search', 'sortBy', 'sortDir']);
    expect(req.request.params.get('offset')).toBe('40');
    req.flush({ items: [DTO], total: 1, limit: 20, offset: 40 });

    expect(total).toBe(1);
  });

  it('convierte los null (descripción y correo) en ausentes y no inventa campos', () => {
    let result: unknown;
    api.get('u-1').subscribe((p) => (result = p));
    http.expectOne(`${BASE}/projects/u-1`).flush(DTO);

    expect(result).toEqual({ ...DTO, description: undefined, ownerEmail: undefined });
  });

  it('mapea el correo del responsable (y null a ausente)', () => {
    let withEmail: unknown;
    api.get('u-1').subscribe((p) => (withEmail = p));
    http.expectOne(`${BASE}/projects/u-1`).flush({ ...DTO, ownerEmail: 'resp@empresa.com' });

    expect(withEmail).toMatchObject({ ownerEmail: 'resp@empresa.com' });
  });

  it('codifica el id en la URL', () => {
    api.get('a/b').subscribe();
    http.expectOne(`${BASE}/projects/a%2Fb`).flush(DTO);
  });

  it('crea con POST y silencia el aviso automático para mostrar el motivo en el formulario', () => {
    const input = { code: 'P-1', name: 'Proyecto', client: 'Cliente', owner: 'R', startDate: '2026-10-02', endDate: '2026-11-30' };
    api.create(input).subscribe();

    const req = http.expectOne(`${BASE}/projects`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(input);
    expect(req.request.context.get(SILENT_ERROR)).toBe(true);
    req.flush(DTO);
  });

  it('edita con PATCH enviando solo lo recibido, incluidos `description: null` y `ownerEmail: null`', () => {
    api.update('u-1', { name: 'Nuevo', description: null, ownerEmail: null }).subscribe();

    const req = http.expectOne(`${BASE}/projects/u-1`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ name: 'Nuevo', description: null, ownerEmail: null });
    expect(req.request.context.get(SILENT_ERROR)).toBe(true);
    req.flush(DTO);
  });

  it('archiva con DELETE', () => {
    let archived: unknown;
    api.archive('u-1').subscribe((r) => (archived = r));

    const req = http.expectOne(`${BASE}/projects/u-1`);
    expect(req.request.method).toBe('DELETE');
    req.flush({ id: 'u-1', archivedAt: '2026-12-06T00:00:00.000Z' });

    expect(archived).toEqual({ id: 'u-1', archivedAt: '2026-12-06T00:00:00.000Z' });
  });

  it('consulta resumen y facetas en sus rutas (no se confunden con un id)', () => {
    api.summary().subscribe();
    api.facets().subscribe();

    http.expectOne(`${BASE}/projects/summary`).flush({});
    http.expectOne(`${BASE}/projects/facets`).flush({ clients: [], owners: [] });
  });
});
