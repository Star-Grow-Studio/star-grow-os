import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';

import { AppConfigService } from '@core/config/services/app-config.service';

const PROBE_MS = 15_000;
/** Respuestas de un proxy o del service worker cuando no logran llegar a la API. */
const UNREACHABLE = [502, 503, 504];

export const isUnreachable = (status: number): boolean => status === 0 || UNREACHABLE.includes(status);

/**
 * Si hay conexión con la API y qué parte de la pantalla viene de la copia local.
 * Lo que manda es si la API responde: `navigator.onLine` es `true` en un wifi sin salida.
 */
@Injectable({ providedIn: 'root' })
export class ConnectionService {
  private readonly config = inject(AppConfigService);
  private readonly router = inject(Router);

  private readonly down = signal(false);
  /** Consultas servidas desde la copia, con la fecha de cada una. */
  private readonly copies = signal<ReadonlyMap<string, number>>(new Map());
  private probe: ReturnType<typeof setTimeout> | undefined;

  readonly offline = this.down.asReadonly();
  /** Momento del dato más antiguo en pantalla; `null` si todo está al día. */
  readonly oldestCopy = computed(() => (this.copies().size ? Math.min(...this.copies().values()) : null));

  constructor() {
    const window = inject(DOCUMENT).defaultView;
    window?.addEventListener('offline', () => this.lost());
    window?.addEventListener('online', () => void this.check());
    this.router.events.subscribe((event) => {
      // La pantalla nueva declara sus propias copias.
      if (event instanceof NavigationEnd && this.copies().size) this.copies.set(new Map());
    });
  }

  servedCopy(url: string, savedAt: number): void {
    this.copies.update((all) => new Map(all).set(url, savedAt));
    this.lost();
  }

  answered(url?: string): void {
    this.recovered();
    if (url && this.copies().has(url)) {
      this.copies.update((all) => new Map([...all].filter(([key]) => key !== url)));
    }
  }

  lost(): void {
    this.down.set(true);
    this.probe ??= setTimeout(() => void this.check(), PROBE_MS);
  }

  private recovered(): void {
    clearTimeout(this.probe);
    this.probe = undefined;
    this.down.set(false);
  }

  /** Cualquier respuesta de la API, aunque sea un error, prueba que hay conexión. */
  private async check(): Promise<void> {
    clearTimeout(this.probe);
    this.probe = undefined;
    const reachable = await fetch(this.config.apiUrlFor('/'), { cache: 'no-store' }).then(
      ({ status }) => !isUnreachable(status),
      () => false,
    );
    if (reachable) this.recovered();
    else this.lost();
  }
}
