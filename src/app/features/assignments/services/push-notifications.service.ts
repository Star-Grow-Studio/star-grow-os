import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { ApiService } from '@core/http/api.service';

export type PushState = 'unsupported' | 'off' | 'on' | 'blocked';

/** Alcance propio: no interfiere con el service worker de la PWA (`ngsw`). */
const SCOPE = '/push-notifications/';

/** Suscripción de este navegador a las notificaciones del usuario activo. */
@Injectable({ providedIn: 'root' })
export class PushNotificationsService {
  private readonly api = inject(ApiService);

  readonly state = signal<PushState>(initialState());

  /** Si ya había permiso, vuelve a asociar el navegador al usuario actual. */
  async refresh(): Promise<void> {
    if (this.state() !== 'unsupported' && Notification.permission === 'granted') {
      await this.enable().catch(() => this.state.set('off'));
    }
  }

  /** Debe llamarse desde un clic: el navegador pide permiso. */
  async enable(): Promise<void> {
    if (this.state() === 'unsupported') return;
    if ((await Notification.requestPermission()) !== 'granted') {
      this.state.set('blocked');
      return;
    }
    const { publicKey } = await firstValueFrom(this.api.get<{ publicKey: string }>('/push/public-key'));
    if (!publicKey) throw new Error('El servidor no tiene las notificaciones configuradas');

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
