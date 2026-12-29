import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { APP_CONFIG } from '@core/config/services/app-config.service';
import { SILENT_ERROR } from '@core/http/http-context.tokens';
import { environment } from '@env/environment';

import { ProjectTeamDirectoryService } from './project-team-directory.service';

const BASE = 'http://api.test/api';

describe('ProjectTeamDirectoryService', () => {
  let service: ProjectTeamDirectoryService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        ProjectTeamDirectoryService,
        { provide: APP_CONFIG, useValue: { ...environment, apiUrl: BASE } },
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(ProjectTeamDirectoryService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('pide el directorio a GET /users con el máximo de página y sin avisos', () => {
    service.list().subscribe();

    const req = http.expectOne((r) => r.url === `${BASE}/users`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('limit')).toBe('200');
    expect(req.request.context.get(SILENT_ERROR)).toBe(true);
    req.flush({ items: [], total: 0, limit: 200, offset: 0 });
  });

  it('devuelve solo activos, con nombre completo y sus grupos', () => {
    let people: unknown;
    service.list().subscribe((p) => (people = p));

    http.expectOne((r) => r.url === `${BASE}/users`).flush({
      items: [
        {
          userId: 'u-1',
          firstName: 'Ana',
          lastName: 'Pérez',
          groups: [{ name: 'Colaboradores' }, { name: 'Auditoría' }],
          status: 'active',
        },
        { userId: 'u-2', firstName: 'Ben', lastName: 'Soto', groups: [], status: 'active' },
        {
          userId: 'u-3',
          firstName: 'Cara',
          lastName: 'Díaz',
          groups: [{ name: 'Líderes de equipo' }],
          status: 'inactive',
        },
      ],
      total: 3,
      limit: 200,
      offset: 0,
    });

    expect(people).toEqual([
      { id: 'u-1', name: 'Ana Pérez', role: 'Colaboradores, Auditoría' },
      { id: 'u-2', name: 'Ben Soto', role: 'Sin grupo' },
    ]);
  });
});
