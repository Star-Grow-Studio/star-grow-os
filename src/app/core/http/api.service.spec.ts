import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { AppConfigService } from '@core/config/services/app-config.service';

import { ApiService } from './api.service';
import { SILENT_ERROR, SKIP_AUTH, SKIP_TENANT } from './http-context.tokens';

describe('ApiService', () => {
  let api: ApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AppConfigService, useValue: { apiUrlFor: (path: string) => `http://api.test${path}` } },
      ],
    });
    api = TestBed.inject(ApiService);
    http = TestBed.inject(HttpTestingController);
  });

  it('antepone la URL de la API, omite parámetros vacíos y respeta las banderas', () => {
    api.get('/items', { params: { page: 1, search: '', client: undefined }, silentError: true }).subscribe();

    const { request } = http.expectOne('http://api.test/items?page=1');
    expect(request.context.get(SILENT_ERROR)).toBe(true);
    expect(request.context.get(SKIP_AUTH)).toBe(false);
  });

  it('no envía sesión ni tenant a un servicio externo', () => {
    api.post('https://externo.test/hook', { a: 1 }).subscribe();

    const { request } = http.expectOne('https://externo.test/hook');
    expect(request.method).toBe('POST');
    expect(request.context.get(SKIP_AUTH)).toBe(true);
    expect(request.context.get(SKIP_TENANT)).toBe(true);
  });
});
