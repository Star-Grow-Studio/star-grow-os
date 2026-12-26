import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { Observable, TimeoutError, catchError, firstValueFrom, from, map, throwError, timeout } from 'rxjs';

import { ApiService } from '@core/http/api.service';
import { createAppError, isAppError } from '@shared/models/app-error.model';
import { createUuid } from '@shared/utils/id.util';

import { ConnectionService, isUnreachable } from './connection.service';
import { OfflineDatabase } from './offline-database.service';
import { OfflineStore } from './offline-store.service';

/** Una acción que se puede registrar sin red. */
export interface OutboxRequest {
  /** A qué pertenece (p. ej. el id de la asignación): lo de un mismo grupo se envía en orden. */
  readonly scope: string;
  readonly kind: string;
  /** Cómo se le nombra a la persona si no se puede enviar. */
  readonly label: string;
  readonly method: 'POST' | 'PATCH';
  readonly path: string;
  readonly body: Readonly<Record<string, unknown>>;
  /** Elemento concreto sobre el que actúa: una tarea, una publicación. */
  readonly target?: string;
  readonly photo?: Blob;
  /** Nombres para mostrarla mientras espera; no se envían. */
  readonly note?: Readonly<Record<string, string>>;
  /** Consultas que quedan viejas al enviarla. */
  readonly refresh: readonly string[];
}

export interface OutboxItem extends OutboxRequest {
  readonly seq?: number;
  readonly owner: string;
  /** El servidor lo usa para no aplicar dos veces la misma acción. */
  readonly id: string;
  /** Cuándo se hizo, según el dispositivo. */
  readonly at: number;
  readonly attempts: number;
  /** Ya la tiene el servidor; se conserva hasta actualizar lo que se ve. */
  readonly sent?: boolean;
  /** Motivo por el que el servidor la rechazó. Detiene lo que venga detrás en su grupo. */
  readonly error?: string;
}

const TIMEOUT_MS = 12_000;
const PHOTO_TIMEOUT_MS = 60_000;
const RETRY_MS = 60_000;
const MAX_ATTEMPTS = 5;
const LOCK = 'sgo-outbox';

/**
 * Cola de envío. Con red, la acción va directa; sin red, o si la respuesta no llega, queda en el
 * dispositivo y se envía sola al volver la señal, en el orden en que se hizo.
 *
 * Cada una lleva un identificador y su antigüedad: repetir un envío dudoso no la duplica y el
 * servidor sabe cuándo ocurrió aunque el reloj del teléfono esté mal.
 */
@Injectable({ providedIn: 'root' })
export class Outbox {
  private readonly api = inject(ApiService);
  private readonly database = inject(OfflineDatabase);
  private readonly store = inject(OfflineStore);
  private readonly connection = inject(ConnectionService);

  private readonly all = signal<readonly OutboxItem[]>([]);
  private readonly running = signal(false);
  private readonly photoUrls = new Map<string, string>();
  private readonly listeners = new Set<(scopes: ReadonlySet<string>) => Promise<unknown>>();
  private readonly tabs = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(LOCK);
  private retryAt = 0;
  private readonly retryTick = signal(0);

  /** Sin «Recordarme» no se guarda nada en el dispositivo y las acciones necesitan red. */
  readonly available = computed(() => this.store.owner() !== null);
  readonly items = this.all.asReadonly();
  readonly sending = this.running.asReadonly();
  readonly waiting = computed(() => this.all().filter((item) => !item.sent && !item.error));
  readonly failed = computed(() => this.all().filter((item) => item.error));
  /** Lo que ya se puede enviar: lo que va detrás de un rechazo espera a que la persona decida. */
  private readonly deliverable = computed(() => {
    const blocked = new Set(this.failed().map((item) => item.scope));
    return this.waiting().filter((item) => !blocked.has(item.scope));
  });
  /** Nada que enviar ni que actualizar por ahora. */
  readonly idle = computed(() => !this.deliverable().length && !this.all().some((item) => item.sent));

  constructor() {
    this.tabs?.addEventListener('message', () => void this.reload());
    effect(() => {
      this.store.owner();
      this.retryAt = 0;
      untracked(() => void this.reload());
    });
    effect(() => {
      this.retryTick();
      if (this.store.owner() && !this.connection.offline() && !this.running() && !this.idle()) {
        untracked(() => void this.flush());
      }
    });
  }

  /** Emite la respuesta del servidor, o `null` si quedó en la cola. */
  send<T>(request: OutboxRequest): Observable<T | null> {
    const owner = this.store.owner();
    const item: OutboxItem = { ...request, owner: owner ?? '', id: createUuid(), at: Date.now(), attempts: 0 };
    // Lo que ya espera en su grupo va primero.
    const behind = this.all().some((other) => other.scope === item.scope && !other.sent);
    if (owner && (behind || this.connection.offline())) return this.enqueue(item);
    return this.deliver<T>(item).pipe(
      catchError((error: unknown) => (owner && undelivered(error) ? this.enqueue(item) : throwError(() => error))),
    );
  }

  /** Foto de la cola, para verla antes de que se envíe. */
  photoUrl(item: OutboxItem): string {
    let url = this.photoUrls.get(item.id);
    if (!url && item.photo) this.photoUrls.set(item.id, (url = URL.createObjectURL(item.photo)));
    return url ?? '';
  }

  /** Avisa a una pantalla para que se actualice; lo enviado se sigue viendo hasta que termina. */
  whenDelivered(update: (scopes: ReadonlySet<string>) => Promise<unknown>): void {
    this.listeners.add(update);
    inject(DestroyRef).onDestroy(() => this.listeners.delete(update));
  }

  async retry(item: OutboxItem): Promise<void> {
    await this.write({ ...item, error: undefined, attempts: 0 });
    this.retryAt = 0;
    await this.reload();
  }

  async discard(item: OutboxItem): Promise<void> {
    await this.remove([item]);
    await this.reload();
  }

  private enqueue(item: OutboxItem): Observable<null> {
    const saved = this.database.run('outbox', 'readwrite', (store) => store.add(item)).then(async (key) => {
      if (key === null) {
        const message = 'No se pudo guardar en el dispositivo. Libera espacio o inténtalo cuando tengas señal.';
        throw createAppError({ kind: 'client', userMessage: message });
      }
      await this.reload();
      return null;
    });
    return from(saved);
  }

  private deliver<T>(item: OutboxItem): Observable<T> {
    const headers = { 'X-Operation-Id': item.id, 'X-Operation-Age': String(Math.max(0, Date.now() - item.at)) };
    const options = { silentError: true, headers };
    const body = item.photo ? toForm(item.body, item.photo, item.at) : item.body;
    const request =
      item.method === 'PATCH'
        ? this.api.patch<T>(item.path, body, options)
        : this.api.post<T>(item.path, body, options);
    return request.pipe(
      timeout(item.photo ? PHOTO_TIMEOUT_MS : TIMEOUT_MS),
      catchError((error: unknown) => {
        if (error instanceof TimeoutError) this.connection.lost();
        return throwError(() => error);
      }),
    );
  }

  private async flush(): Promise<void> {
    if (this.running() || Date.now() < this.retryAt) return;
    this.running.set(true);
    try {
      if (!navigator.locks) await this.drain();
      else {
        await navigator.locks.request(LOCK, { ifAvailable: true }, async (lock) => {
          // Otra pestaña ya la está enviando.
          if (lock) await this.drain();
          else this.retryIn(5_000);
        });
      }
    } finally {
      this.running.set(false);
    }
  }

  private async drain(): Promise<void> {
    const owner = this.store.owner();
    if (!owner) return;
    await this.reload();
    for (;;) {
      const next = this.deliverable()[0];
      if (!next) break;
      const goOn = await this.deliverQueued(next);
      if (!goOn || this.store.owner() !== owner) return;
    }
    await this.settle();
  }

  /** `false` si no vale la pena seguir con los demás por ahora. */
  private async deliverQueued(item: OutboxItem): Promise<boolean> {
    try {
      await firstValueFrom(this.deliver(item).pipe(map(() => true)), { defaultValue: true });
      await this.write({ ...item, sent: true });
      return true;
    } catch (error) {
      // Sin red se retoma al recuperarla; con la sesión vencida, al volver a entrar.
      if (undelivered(error)) return false;
      if (isAppError(error) && error.kind === 'unauthorized') {
        this.retryIn(RETRY_MS);
        return false;
      }
      const attempts = item.attempts + 1;
      if (isTemporary(error) && attempts < MAX_ATTEMPTS) {
        this.retryIn(RETRY_MS);
        await this.write({ ...item, attempts });
        return false;
      }
      await this.write({ ...item, attempts, error: reasonOf(error) });
      return true;
    }
  }

  /** Vuelve a consultar lo que cambió y solo entonces olvida lo enviado: la pantalla no retrocede. */
  private async settle(): Promise<void> {
    const sent = this.all().filter((item) => item.sent);
    if (!sent.length) return;
    try {
      for (const path of new Set(sent.flatMap((item) => item.refresh))) {
        await firstValueFrom(this.api.get(path, { silentError: true, noCopy: true }).pipe(timeout(TIMEOUT_MS)));
      }
      const scopes = new Set(sent.map((item) => item.scope));
      await Promise.all([...this.listeners].map((update) => update(scopes)));
    } catch {
      this.retryIn(RETRY_MS);
      return;
    }
    await this.remove(sent);
    await this.reload();
  }

  private retryIn(ms: number): void {
    this.retryAt = Date.now() + ms;
    setTimeout(() => this.retryTick.update((n) => n + 1), ms + 50);
  }

  private async reload(): Promise<void> {
    const owner = this.store.owner();
    const items = owner
      ? await this.database.run<OutboxItem[]>('outbox', 'readonly', (store) => store.index('owner').getAll(owner))
      : [];
    if (this.store.owner() !== owner) return;
    this.all.set(items ?? []);
    for (const [id, url] of this.photoUrls) {
      if (items?.some((item) => item.id === id)) continue;
      URL.revokeObjectURL(url);
      this.photoUrls.delete(id);
    }
  }

  private async write(item: OutboxItem): Promise<void> {
    await this.database.run('outbox', 'readwrite', (store) => store.put(item));
    await this.reload();
    this.tabs?.postMessage(null);
  }

  private async remove(items: readonly OutboxItem[]): Promise<void> {
    for (const { seq } of items) await this.database.run('outbox', 'readwrite', (store) => store.delete(seq!));
    this.tabs?.postMessage(null);
  }
}

/** No se sabe si llegó: se puede repetir porque el servidor reconoce el identificador. */
function undelivered(error: unknown): boolean {
  if (error instanceof TimeoutError) return true;
  return isAppError(error) && (error.kind === 'network' || (error.status !== undefined && isUnreachable(error.status)));
}

function isTemporary(error: unknown): boolean {
  if (!isAppError(error)) return true;
  return error.kind === 'server' || error.status === 429 || error.status === 408;
}

function reasonOf(error: unknown): string {
  if (!isAppError(error)) return 'Ocurrió un error inesperado.';
  // En un conflicto el servidor explica qué cambió; el mensaje genérico no ayuda a decidir.
  return error.kind === 'conflict' || error.kind === 'not-found' ? error.technicalMessage : error.userMessage;
}

function toForm(fields: OutboxRequest['body'], photo: Blob, at: number): FormData {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.append(name, String(value));
  form.append('file', photo, `evidencia-${at}.jpg`);
  return form;
}
