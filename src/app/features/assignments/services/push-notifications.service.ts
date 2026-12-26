import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { ApiService } from '@core/http/api.service';
import { NotificationService } from '@core/notifications/services/notification.service';
import { isAppError } from '@shared/models/app-error.model';

export type PushState = 'unsupported' | 'off' | 'on' | 'blocked';

/** Alcance propio: no interfiere con el service worker de la PWA (`ngsw`). */
const SCOPE = '/push-notifications/';

/** Suscripción de este navegador a las notificaciones del usuario activo. */
@Injectable({ providedIn: 'root' })
export class PushNotificationsService {
  private readonly api = inject(ApiService);
  private readonly notices = inject(NotificationService);

  readonly state = signal<PushState>(initialState());

  /** Si ya había permiso, vuelve a asociar el navegador al usuario actual. */
  async refresh(): Promise<void> {
    if (this.state() !== 'unsupported' && Notification.permission === 'granted') {
      await this.subscribe().catch(() => this.state.set('off'));
    }
  }

  /** Debe llamarse desde un clic: el navegador pide permiso. Avisa del resultado. */
  async enable(): Promise<void> {
    if (this.state() === 'unsupported') return;
    const permission = await Notification.requestPermission();
    if (permission === 'denied') {
      this.state.set('blocked');
      this.notices.error(
        'Permítelas en los ajustes del sitio, junto a la dirección, y recarga la página.',
        'El navegador bloquea las notificaciones',
      );
      return;
    }
    // Cerró el aviso sin elegir: puede volver a intentarlo.
    if (permission !== 'granted') return;
    try {
      await this.subscribe();
      this.notices.success('Recibirás los avisos en este dispositivo.', 'Notificaciones activadas');
    } catch (error) {
      this.notices.error(reasonFor(error), 'No se pudieron activar las notificaciones');
    }
  }

  /** De una en una, también entre pestañas: a la vez, el navegador se registraría dos veces. */
  private async subscribe(): Promise<void> {
    await navigator.locks.request('sgo-push', () => this.register());
  }

  private async register(): Promise<void> {
    const { publicKey } = await firstValueFrom(this.api.get<{ publicKey: string }>('/push/public-key'));
    if (!publicKey) throw new NotConfiguredError();

    const registration = await navigator.serviceWorker.register('/push-sw.js', { scope: SCOPE });
    await activated(registration);
    const subscription =
      (await registration.pushManager.getSubscription()) ??
      (await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: toBytes(publicKey),
      }));
    await firstValueFrom(this.api.post('/push/subscriptions', subscription.toJSON()));
    this.state.set('on');
  }
}

class NotConfiguredError extends Error {}

function reasonFor(error: unknown): string {
  if (error instanceof NotConfiguredError) return 'El servidor todavía no las tiene configuradas.';
  // El navegador no llega a su propio servicio de avisos (sin red, o desactivado como en Brave).
  if (error instanceof DOMException) return 'El navegador no pudo conectar con su servicio de notificaciones.';
  return isAppError(error) ? error.userMessage : 'Inténtalo de nuevo.';
}

function initialState(): PushState {
  const supported =
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    typeof window !== 'undefined' &&
    'PushManager' in window &&
    'Notification' in window;
  if (!supported) return 'unsupported';
  return Notification.permission === 'denied' ? 'blocked' : 'off';
}

function activated(registration: ServiceWorkerRegistration): Promise<void> {
  const worker = registration.installing ?? registration.waiting;
  if (registration.active || !worker) return Promise.resolve();
  return new Promise((resolve) =>
    worker.addEventListener('statechange', () => {
      if (worker.state === 'activated') resolve();
    }),
  );
}

function toBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}
