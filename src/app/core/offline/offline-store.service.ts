import { Injectable, computed, effect, inject } from '@angular/core';

import { SessionService } from '@core/auth/services/session.service';
import { AppConfigService } from '@core/config/services/app-config.service';

import { OfflineDatabase } from './offline-database.service';

export interface SavedResponse {
  readonly body: unknown;
  readonly savedAt: number;
}

interface ResponseRow extends SavedResponse {
  readonly owner: string;
  readonly url: string;
}

interface PhotoRow {
  readonly owner: string;
  readonly id: string;
  readonly blob: Blob;
  readonly savedAt: number;
}

const MAX_PHOTOS = 300;
/** La API admite 100 peticiones por minuto: las fotos no deben agotarlas. */
const PHOTO_PAUSE_MS = 1_000;
/** Solo se guardan las fotos del trabajo en campo y la marca, no galerías completas. */
const WITH_PHOTOS = /\/(?:assignments|requests)\/[^/?]+(?:\/(?:evidences|request-photos|feedback))?$|\/tenants\//;
/** Una cadena JSON que apunta a un archivo de la API: la firma cambia en cada consulta, el id no. */
const FILE_URL = /"([^"]*\bfiles\/([0-9a-f-]{36})\/content[^"]*)"/g;

/**
 * Copia local de lo consultado, para verlo sin conexión.
 *
 * Cada usuario y empresa tiene la suya. Se borra al cerrar sesión y no se guarda nada si el
 * usuario no pidió recordar la sesión: en un equipo compartido no debe quedar rastro. Lo que esté
 * por enviar es aparte (`Outbox`): eso no se borra, porque es trabajo que solo existe aquí.
 */
@Injectable({ providedIn: 'root' })
export class OfflineStore {
  private readonly session = inject(SessionService);
  private readonly config = inject(AppConfigService);
  private readonly database = inject(OfflineDatabase);

  private readonly photoUrls = new Map<string, string>();
  private readonly pendingPhotos = new Map<string, { owner: string; url: string }>();
  private savingPhotos = false;

  /** De quién es la copia; `null` si no se debe guardar nada. */
  readonly owner = computed(() => {
    const context = this.session.activeContext();
    const user = this.session.user();
    return typeof indexedDB !== 'undefined' && this.session.persistent() && user && context?.type === 'tenant'
      ? `${user.id}:${context.tenantId}`
      : null;
  });

  constructor() {
    effect(() => {
      if (!this.session.isAuthenticated()) void this.clear();
    });
  }

  async read(owner: string, url: string): Promise<SavedResponse | null> {
    const row = await this.database.run<ResponseRow>('responses', 'readonly', (store) => store.get([owner, url]));
    return row ? { savedAt: row.savedAt, body: await this.withLocalPhotos(owner, row.body) } : null;
  }

  async save(owner: string, url: string, body: unknown): Promise<void> {
    // Una respuesta que llega tarde no debe revivir la copia de quien ya cerró sesión.
    if (this.owner() !== owner) return;
    await this.database.run('responses', 'readwrite', (store) =>
      store.put({ owner, url, body, savedAt: Date.now() } satisfies ResponseRow),
    );
    if (WITH_PHOTOS.test(url)) this.keepPhotos(owner, body);
  }

  async clear(): Promise<void> {
    this.pendingPhotos.clear();
    for (const url of this.photoUrls.values()) URL.revokeObjectURL(url);
    this.photoUrls.clear();
    await this.database.run('responses', 'readwrite', (store) => store.clear());
    await this.database.run('photos', 'readwrite', (store) => store.clear());
  }

  /** Cambia las URLs firmadas, ya caducadas, por las fotos guardadas en el dispositivo. */
  private async withLocalPhotos(owner: string, body: unknown): Promise<unknown> {
    const json = JSON.stringify(body) ?? 'null';
    const ids = new Set([...json.matchAll(FILE_URL)].map((match) => match[2]));
    if (!ids.size) return body;
    for (const id of ids) {
      if (this.photoUrls.has(id)) continue;
      const row = await this.database.run<PhotoRow>('photos', 'readonly', (store) => store.get([owner, id]));
      if (row) this.photoUrls.set(id, URL.createObjectURL(row.blob));
    }
    return JSON.parse(
      json.replace(FILE_URL, (whole, _url: string, id: string) => {
        const local = this.photoUrls.get(id);
        return local ? JSON.stringify(local) : whole;
      }),
    );
  }

  private keepPhotos(owner: string, body: unknown): void {
    if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
    for (const [, url, id] of (JSON.stringify(body) ?? '').matchAll(FILE_URL)) {
      this.pendingPhotos.set(id, { owner, url });
    }
    void this.savePhotos();
  }

  private async savePhotos(): Promise<void> {
    if (this.savingPhotos) return;
    this.savingPhotos = true;
    try {
      for (let next = this.takePhoto(); next; next = this.takePhoto()) {
        const { id, owner, url } = next;
        if (await this.database.run('photos', 'readonly', (store) => store.getKey([owner, id]))) continue;
        const address = /^https?:/i.test(url) ? url : this.config.apiUrlFor(`/${url}`);
        const blob = await fetch(address).then(
          (response) => (response.ok ? response.blob() : null),
          () => null,
        );
        // Mientras descargaba se pudo cerrar la sesión o cambiar de empresa.
        if (blob && this.owner() === owner) {
          await this.database.run('photos', 'readwrite', (store) =>
            store.put({ owner, id, blob, savedAt: Date.now() } satisfies PhotoRow),
          );
        }
        await new Promise((resolve) => setTimeout(resolve, PHOTO_PAUSE_MS));
      }
      await this.trimPhotos();
    } finally {
      this.savingPhotos = false;
    }
  }

  private takePhoto(): { id: string; owner: string; url: string } | null {
    const [next] = this.pendingPhotos;
    if (!next) return null;
    this.pendingPhotos.delete(next[0]);
    return { id: next[0], ...next[1] };
  }

  /** Conserva las más recientes para no llenar el dispositivo. */
  private async trimPhotos(): Promise<void> {
    const excess = ((await this.database.run<number>('photos', 'readonly', (store) => store.count())) ?? 0) - MAX_PHOTOS;
    if (excess <= 0) return;
    const keys = await this.database.run<IDBValidKey[]>('photos', 'readonly', (store) =>
      store.index('savedAt').getAllKeys(null, excess),
    );
    // Las claves de un índice son las del registro: [dueño, id].
    for (const key of keys ?? []) await this.database.run('photos', 'readwrite', (store) => store.delete(key));
  }
}
