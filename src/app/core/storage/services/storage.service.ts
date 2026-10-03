import { Injectable, inject } from '@angular/core';

import { LoggerService } from '@core/error-handler/services/logger.service';
import type { StorageTarget } from '@core/storage/models/storage.model';

/** Prefijo de todas las claves gestionadas por la aplicación. */
const STORAGE_PREFIX = 'sgo';

/**
 * Acceso tipado a `localStorage` / `sessionStorage`.
 *
 * - Serializa JSON automáticamente.
 * - Tolera entornos sin almacenamiento (modo privado, SSR futuro, tests).
 * - Sólo manipula claves con el prefijo de Star Grow OS.
 */
@Injectable({ providedIn: 'root' })
export class StorageService {
  private readonly logger = inject(LoggerService);

  /** Lee y deserializa un valor. Devuelve `null` si no existe o es inválido. */
  read<T>(key: string, target: StorageTarget = 'local'): T | null {
    const storage = this.resolve(target);

    if (!storage) {
      return null;
    }

    const raw = storage.getItem(this.toFullKey(key));

    if (raw === null) {
      return null;
    }

    try {
      return JSON.parse(raw) as T;
    } catch {
      // El valor no es JSON válido: se descarta para no romper el arranque.
      this.logger.warn(`Valor inválido en almacenamiento (${key}); se descarta.`);
      this.remove(key, target);

      return null;
    }
  }

  /** Escribe un valor serializado. */
  write<T>(key: string, value: T, target: StorageTarget = 'local'): void {
    const storage = this.resolve(target);

    if (!storage) {
      return;
    }

    try {
      storage.setItem(this.toFullKey(key), JSON.stringify(value));
    } catch {
      this.logger.warn(`No se pudo escribir en almacenamiento (${key}).`);
    }
  }

  /** Elimina una clave. */
  remove(key: string, target: StorageTarget = 'local'): void {
    this.resolve(target)?.removeItem(this.toFullKey(key));
  }

  /** Indica si la clave existe. */
  has(key: string, target: StorageTarget = 'local'): boolean {
    return this.resolve(target)?.getItem(this.toFullKey(key)) !== null;
  }

  /** Elimina todas las claves de Star Grow OS del destino indicado. */
  clear(target: StorageTarget = 'local'): void {
    const storage = this.resolve(target);

    if (!storage) {
      return;
    }

    const keys = Object.keys(storage).filter((key) => key.startsWith(STORAGE_PREFIX));

    for (const key of keys) {
      storage.removeItem(key);
    }
  }

  private toFullKey(key: string): string {
    return `${STORAGE_PREFIX}.${key}`;
  }

  private resolve(target: StorageTarget): Storage | null {
    if (typeof window === 'undefined') {
      return null;
    }

    try {
      return target === 'session' ? window.sessionStorage : window.localStorage;
    } catch {
      // Algunos navegadores lanzan al acceder en modo restringido.
      this.logger.warn('Almacenamiento no disponible en este navegador.');

      return null;
    }
  }
}
