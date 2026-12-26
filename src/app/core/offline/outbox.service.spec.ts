import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NEVER, firstValueFrom, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiService } from '@core/http/api.service';
import { createAppError } from '@shared/models/app-error.model';

import { ConnectionService } from './connection.service';
import { OfflineDatabase } from './offline-database.service';
import { OfflineStore } from './offline-store.service';
import { Outbox, type OutboxItem, type OutboxRequest } from './outbox.service';

const request = (kind: string, scope = 'a1'): OutboxRequest => ({
  scope,
  kind,
  label: kind,
  method: 'POST',
  path: `/assignments/${scope}/${kind}`,
  body: {},
  refresh: [`/assignments/${scope}`],
});
const failure = (kind: 'network' | 'conflict' | 'server', status?: number) =>
  throwError(() => createAppError({ kind, status, userMessage: 'genérico', technicalMessage: 'La asignación fue cancelada' }));

describe('Outbox', () => {
  let outbox: Outbox;
  let rows: OutboxItem[];
  let full: boolean;
  const owner = signal<string | null>('ana:demo');
  const offline = signal(false);
  const api = { post: vi.fn(), patch: vi.fn(), get: vi.fn() };

  /** Tabla en memoria con lo que usa la cola de IndexedDB. */
  const table = {
    add: (row: OutboxItem) => {
      if (full) return { result: null };
      const seq = Math.max(0, ...rows.map((r) => r.seq!)) + 1;
      rows.push({ ...row, seq });
      return { result: seq };
    },
    put: (row: OutboxItem) => {
      rows = rows.map((r) => (r.seq === row.seq ? row : r));
      return { result: row.seq };
    },
    delete: (seq: number) => {
      rows = rows.filter((r) => r.seq !== seq);
      return { result: undefined };
    },
    index: () => ({ getAll: (who: string) => ({ result: rows.filter((r) => r.owner === who) }) }),
  };
  const sentPaths = () => api.post.mock.calls.map(([path]) => String(path).split('/').pop());
  const idOf = (call: number) => api.post.mock.calls[call][2].headers['X-Operation-Id'];
  const settle = async () => {
    for (let i = 0; i < 5; i += 1) {
      TestBed.tick();
      await vi.advanceTimersByTimeAsync(1);
    }
  };

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.resetAllMocks();
    rows = [];
    full = false;
    owner.set('ana:demo');
    offline.set(false);
    api.get.mockReturnValue(of({}));
    api.post.mockReturnValue(of({ ok: true }));
    vi.stubGlobal('BroadcastChannel', undefined);
    TestBed.configureTestingModule({
      providers: [
        { provide: ApiService, useValue: api },
        { provide: OfflineStore, useValue: { owner } },
        { provide: ConnectionService, useValue: { offline, lost: () => offline.set(true) } },
        {
          provide: OfflineDatabase,
          useValue: { run: async (_: string, __: string, action: (t: unknown) => { result: unknown }) => action(table).result ?? null },
        },
      ],
    });
    outbox = TestBed.inject(Outbox);
    await settle();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('con red va directa, con su identificador, y no toca la cola', async () => {
    expect(await firstValueFrom(outbox.send(request('start')))).toEqual({ ok: true });
    expect(idOf(0)).toMatch(/^[0-9a-f-]{36}$/);
    expect(rows).toEqual([]);
  });

  it('sin red la guarda y al volver la envía en orden, con su antigüedad', async () => {
    offline.set(true);
    expect(await firstValueFrom(outbox.send(request('start')))).toBeNull();
    await firstValueFrom(outbox.send(request('task')));
    expect(api.post).not.toHaveBeenCalled();
    expect(outbox.waiting()).toHaveLength(2);

    await vi.advanceTimersByTimeAsync(3_600_000);
    offline.set(false);
    await settle();
    expect(sentPaths()).toEqual(['start', 'task']);
    expect(Number(api.post.mock.calls[0][2].headers['X-Operation-Age'])).toBeGreaterThanOrEqual(3_600_000);
    expect(api.get).toHaveBeenCalledWith('/assignments/a1', { silentError: true, noCopy: true });
    expect(outbox.items()).toEqual([]);
  });

  it('si la respuesta no llega, repite con el mismo identificador', async () => {
    api.post.mockReturnValueOnce(NEVER);
    const result = firstValueFrom(outbox.send(request('start')));
    await vi.advanceTimersByTimeAsync(12_000);
    expect(await result).toBeNull();
    offline.set(false);
    await settle();
    expect(sentPaths()).toEqual(['start', 'start']);
    expect(idOf(1)).toBe(idOf(0));
  });

  it('un rechazo detiene lo que sigue en esa asignación, no lo de las demás', async () => {
    offline.set(true);
    for (const item of [request('start'), request('task'), request('start', 'b2')]) {
      await firstValueFrom(outbox.send(item));
    }
    api.post.mockReturnValueOnce(failure('conflict', 409));
    offline.set(false);
    await settle();
    expect(api.post.mock.calls.map(([path]) => path)).toEqual(['/assignments/a1/start', '/assignments/b2/start']);
    expect(outbox.failed()).toMatchObject([{ kind: 'start', error: 'La asignación fue cancelada' }]);
    expect(outbox.waiting()).toHaveLength(1);
    // Lo que espera detrás no la mantiene ocupada ni la hace dar vueltas.
    expect(outbox.idle()).toBe(true);
    const run = vi.spyOn(TestBed.inject(OfflineDatabase), 'run');
    await settle();
    expect(run).not.toHaveBeenCalled();

    await outbox.discard(outbox.failed()[0]);
    await settle();
    expect(sentPaths()).toEqual(['start', 'start', 'task']);
    expect(outbox.items()).toEqual([]);
  });

  it('lo enviado se conserva hasta poder actualizar la pantalla', async () => {
    offline.set(true);
    await firstValueFrom(outbox.send(request('start')));
    api.get.mockReturnValue(failure('network'));
    offline.set(false);
    await settle();
    expect(outbox.items()).toMatchObject([{ kind: 'start', sent: true }]);

    api.get.mockReturnValue(of({}));
    await vi.advanceTimersByTimeAsync(61_000);
    await settle();
    expect(sentPaths()).toEqual(['start']);
    expect(outbox.items()).toEqual([]);
  });

  it('un fallo del servidor se reintenta más tarde y al final se muestra', async () => {
    offline.set(true);
    await firstValueFrom(outbox.send(request('start')));
    api.post.mockReturnValue(failure('server', 500));
    offline.set(false);
    await settle();
    expect(api.post).toHaveBeenCalledTimes(1);
    for (let i = 0; i < 6; i += 1) {
      await vi.advanceTimersByTimeAsync(61_000);
      await settle();
    }
    expect(api.post).toHaveBeenCalledTimes(5);
    expect(outbox.failed()).toHaveLength(1);
  });

  it('si no cabe en el dispositivo lo dice, y sin sesión recordada el fallo llega a la pantalla', async () => {
    offline.set(true);
    full = true;
    await expect(firstValueFrom(outbox.send(request('start')))).rejects.toMatchObject({ kind: 'client' });

    owner.set(null);
    api.post.mockReturnValue(failure('network'));
    await expect(firstValueFrom(outbox.send(request('start')))).rejects.toMatchObject({ kind: 'network' });
  });

  it('lo pendiente de una persona no se envía con la sesión de otra', async () => {
    offline.set(true);
    await firstValueFrom(outbox.send(request('start')));
    owner.set('luis:demo');
    offline.set(false);
    await settle();
    expect(api.post).not.toHaveBeenCalled();
    owner.set('ana:demo');
    await settle();
    expect(sentPaths()).toEqual(['start']);
  });
});
