import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';

import type { BackendTenantSummary } from '@core/auth/models/session.model';
import { SessionService } from '@core/auth/services/session.service';

const BOOT_SPLASH_ID = 'sg-boot-splash';
const BOOT_FADE_MS = 300;
const DEFAULT_MIN_DISPLAY_MS = 450;

/**
 * Controlador global del Splash Screen de Star Grow OS.
 *
 * - Gestiona el retiro suave del splash inicial (`#sg-boot-splash` en `index.html`)
 *   cuando termina el arranque y la primera navegación.
 * - Muestra el splash de transición en operaciones de ciclo de vida de sesión
 *   (por ejemplo, al cerrar sesión).
 */
@Injectable({ providedIn: 'root' })
export class SplashService {
  private readonly document = inject(DOCUMENT);
  private readonly session = inject(SessionService);

  private readonly visibleState = signal(false);
  private readonly messageState = signal('Cargando tu espacio de trabajo…');
  private readonly subtitleState = signal<string | null>(null);
  private readonly companyState = signal<BackendTenantSummary | null>(null);

  private hideTimer: ReturnType<typeof setTimeout> | null = null;
  private bootCompleted = false;

  readonly visible = this.visibleState.asReadonly();
  readonly message = this.messageState.asReadonly();
  readonly subtitle = this.subtitleState.asReadonly();
  readonly company = this.companyState.asReadonly();

  /** Muestra el splash screen con un mensaje contextual. */
  show(message = 'Procesando…', subtitle: string | null = null): void {
    this.clearHideTimer();
    this.messageState.set(message);
    this.subtitleState.set(subtitle);
    // Se copia: al cerrar sesión, la empresa desaparece antes que el splash.
    this.companyState.set(this.session.backendTenant());
    this.visibleState.set(true);
  }

  /** Oculta inmediatamente el splash screen en runtime. */
  hide(): void {
    this.clearHideTimer();
    this.visibleState.set(false);
  }

  /** Oculta el splash tras un margen mínimo para evitar parpadeos en transiciones rápidas. */
  hideAfter(delayMs = DEFAULT_MIN_DISPLAY_MS): void {
    this.clearHideTimer();

    if (delayMs <= 0) {
      this.visibleState.set(false);
      return;
    }

    this.hideTimer = setTimeout(() => {
      this.hideTimer = null;
      this.visibleState.set(false);
    }, delayMs);
  }

  /** Retira del DOM el splash inicial de `index.html` con transición suave. */
  completeBoot(): void {
    if (this.bootCompleted) {
      return;
    }
    this.bootCompleted = true;

    const bootElement = this.document?.getElementById(BOOT_SPLASH_ID);
    if (!bootElement) {
      return;
    }

    bootElement.classList.add('sg-boot-splash--hidden');
    setTimeout(() => {
      bootElement.remove();
    }, BOOT_FADE_MS);
  }

  private clearHideTimer(): void {
    if (this.hideTimer !== null) {
      clearTimeout(this.hideTimer);
      this.hideTimer = null;
    }
  }
}
