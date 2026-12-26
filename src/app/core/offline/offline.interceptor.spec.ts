import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { firstValueFrom, forkJoin } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppConfigService } from '@core/config/services/app-config.service';
import { NO_COPY, SKIP_AUTH } from '@core/http/http-context.tokens';

import { ConnectionService } from './connection.service';
import { offlineInterceptor } from './offline.interceptor';
import { OfflineStore } from './offline-store.service';

const URL = 'http://api.test/assignments';

describe('offlineInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let connection: ConnectionService;
  let owner: string | null;
  const saved = new Map<string, unknown>();
  const store = {
    owner: () => owner,
    save: vi.fn(async (who: string, url: string, body: unknown) => void saved.set(`${who}|${url}`, body)),
    read: vi.fn(async (who: string, url: string) =>
      saved.has(`${who}|${url}`) ? { body: saved.get(`${who}|${url}`), savedAt: 1_000 } : null,
    ),
  };

  beforeEach(() => {
    owner = 'ana:demo';
    saved.clear();
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([offlineInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AppConfigService, useValue: { apiUrlFor: (path: string) => `http://api.test${path}` } },
        { provide: OfflineStore, useValue: store },
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    connection = TestBed.inject(ConnectionService);
  });

  afterEach(() => {
    connection.answered();
    vi.useRealTimers();
  });

  const fail = (status = 0) =>
    status
      ? backend.expectOne(URL).flush(null, { status, statusText: 'x' })
      : backend.expectOne(URL).error(new ProgressEvent('error'));

  it('guarda lo consultado y lo devuelve cuando no hay red', async () => {
    const online = firstValueFrom(http.get(URL));
    backend.expectOne(URL).flush([{ id: 'a' }]);
    expect(await online).toEqual([{ id: 'a' }]);
    expect(connection.offline()).toBe(false);

    const offline = firstValueFrom(http.get(URL));
    fail();
    expect(await offline).toEqual([{ id: 'a' }]);
    expect(connection.offline()).toBe(true);
    expect(connection.oldestCopy()).toBe(1_000);
  });

  it('el 504 del service worker cuenta como sin red, y al volver deja de marcarse', async () => {
    saved.set(`ana:demo|${URL}`, ['copia']);
    const offline = firstValueFrom(http.get(URL));
    fail(504);
    expect(await offline).toEqual(['copia']);

    const back = firstValueFrom(http.get(URL));
    backend.expectOne(URL).flush(['nuevo']);
    expect(await back).toEqual(['nuevo']);
    expect(connection.offline()).toBe(false);
    expect(connection.oldestCopy()).toBeNull();
  });

  it('un rechazo de la API no se tapa con la copia', async () => {
    saved.set(`ana:demo|${URL}`, ['copia']);
    const denied = firstValueFrom(http.get(URL));
    fail(403);
    await expect(denied).rejects.toMatchObject({ status: 403 });
    expect(connection.offline()).toBe(false);
  });

  it('sin copia, o con la de otro usuario, el fallo llega a la pantalla', async () => {
    saved.set(`ana:demo|${URL}`, ['de Ana']);
    owner = 'luis:demo';
    const other = firstValueFrom(http.get(URL));
    fail();
    await expect(other).rejects.toMatchObject({ status: 0 });
  });

  it('quien exige la respuesta del servidor no recibe la copia', async () => {
    saved.set(`ana:demo|${URL}`, ['copia']);
    const fresh = firstValueFrom(http.get(URL, { context: new HttpContext().set(NO_COPY, true) }));
    fail();
    await expect(fresh).rejects.toMatchObject({ status: 0 });
  });

  it('con señal débil muestra la copia y la consulta termina', async () => {
    vi.useFakeTimers();
    saved.set(`ana:demo|${URL}`, ['copia']);
    const slow = firstValueFrom(forkJoin([http.get(URL)]));
    const pending = backend.expectOne(URL);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await slow).toEqual([['copia']]);
    expect(pending.cancelled).toBe(true);
  });

  it('no guarda sesión, consultas públicas ni escrituras', async () => {
    const context = new HttpContext().set(SKIP_AUTH, true);
    http.get('http://api.test/me/access').subscribe();
    http.get(URL, { context }).subscribe();
    http.post(`${URL}/1`, {}).subscribe();
    backend.expectOne('http://api.test/me/access').flush({});
    backend.expectOne(URL).flush([]);
    backend.expectOne(`${URL}/1`).flush({});
    expect(store.save).not.toHaveBeenCalled();
  });

  it('sin dueño (sesión no recordada) no guarda nada', () => {
    owner = null;
    http.get(URL).subscribe();
    backend.expectOne(URL).flush([]);
    expect(store.save).not.toHaveBeenCalled();
  });
});
