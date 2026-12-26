import { Injectable } from '@angular/core';

export type OfflineTable = 'responses' | 'photos' | 'outbox';

const DB_NAME = 'sgo-offline';
const DB_VERSION = 2;
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

/** Base de datos del dispositivo (IndexedDB). Sin ella, o sin espacio, todo devuelve `null`. */
@Injectable({ providedIn: 'root' })
export class OfflineDatabase {
  private database: Promise<IDBDatabase | null> | undefined;

  /** Termina cuando la transacción queda escrita, no antes: lo que se da por guardado lo está. */
  async run<T>(
    table: OfflineTable,
    mode: IDBTransactionMode,
    action: (store: IDBObjectStore) => IDBRequest,
  ): Promise<T | null> {
    const db = await (this.database ??= openDatabase());
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const transaction = db.transaction(table, mode);
        const request = action(transaction.objectStore(table));
        transaction.oncomplete = () => resolve((request.result as T | undefined) ?? null);
        transaction.onabort = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
}

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = ({ oldVersion }) => {
      const db = request.result;
      if (oldVersion < 1) {
        db.createObjectStore('responses', { keyPath: ['owner', 'url'] }).createIndex('savedAt', 'savedAt');
        db.createObjectStore('photos', { keyPath: ['owner', 'id'] }).createIndex('savedAt', 'savedAt');
      }
      if (oldVersion < 2) {
        db.createObjectStore('outbox', { keyPath: 'seq', autoIncrement: true }).createIndex('owner', 'owner');
      }
    };
    request.onerror = () => resolve(null);
    request.onsuccess = () => {
      const db = request.result;
      // Otra pestaña con una versión más nueva necesita actualizarla.
      db.onversionchange = () => db.close();
      dropOldResponses(db);
      resolve(db);
    };
  });
}

function dropOldResponses(db: IDBDatabase): void {
  const cursor = db
    .transaction('responses', 'readwrite')
    .objectStore('responses')
    .index('savedAt')
    .openCursor(IDBKeyRange.upperBound(Date.now() - MAX_AGE_MS));
  cursor.onsuccess = () => {
    cursor.result?.delete();
    cursor.result?.continue();
  };
}
