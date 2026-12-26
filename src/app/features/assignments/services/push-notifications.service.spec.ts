import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiService } from '@core/http/api.service';
import { NotificationService } from '@core/notifications/services/notification.service';

import { PushNotificationsService } from './push-notifications.service';

describe('PushNotificationsService', () => {
  const notices = { success: vi.fn(), error: vi.fn() };
  const api = { get: vi.fn(), post: vi.fn(() => of(null)) };
  const subscribe = vi.fn();
  let answer: NotificationPermission;

  beforeEach(() => {
    vi.clearAllMocks();
    answer = 'granted';
    api.get.mockReturnValue(of({ publicKey: 'QUJD' }));
    subscribe.mockResolvedValue({ toJSON: () => ({ endpoint: 'x' }) });
    vi.stubGlobal('Notification', { permission: 'default', requestPermission: () => Promise.resolve(answer) });
    vi.stubGlobal('PushManager', class {});
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        register: () =>
          Promise.resolve({ active: {}, pushManager: { getSubscription: () => Promise.resolve(null), subscribe } }),
      },
    });
    Object.defineProperty(navigator, 'locks', {
      configurable: true,
      value: { request: (_name: string, run: () => Promise<void>) => run() },
    });
    TestBed.configureTestingModule({
      providers: [
        { provide: ApiService, useValue: api },
        { provide: NotificationService, useValue: notices },
      ],
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(navigator, 'serviceWorker');
    Reflect.deleteProperty(navigator, 'locks');
  });

  const enable = async () => {
    const push = TestBed.inject(PushNotificationsService);
    await push.enable();
    return push.state();
  };

  it('activa, registra el navegador y lo confirma', async () => {
    expect(await enable()).toBe('on');
    expect(api.post).toHaveBeenCalledWith('/push/subscriptions', { endpoint: 'x' });
    expect(notices.success).toHaveBeenCalled();
  });

  it('si se cierra el aviso sin elegir, se puede volver a intentar', async () => {
    answer = 'default';
    expect(await enable()).toBe('off');
    expect(notices.error).not.toHaveBeenCalled();
  });

  it('bloqueadas, explica cómo permitirlas', async () => {
    answer = 'denied';
    expect(await enable()).toBe('blocked');
    expect(notices.error).toHaveBeenCalledWith(expect.stringContaining('ajustes del sitio'), expect.any(String));
  });

  it('dice la causa cuando falla el servidor o el navegador', async () => {
    api.get.mockReturnValue(of({ publicKey: '' }));
    expect(await enable()).toBe('off');
    expect(notices.error).toHaveBeenLastCalledWith(expect.stringContaining('servidor'), expect.any(String));

    api.get.mockReturnValue(of({ publicKey: 'QUJD' }));
    subscribe.mockRejectedValue(new DOMException('push service error', 'AbortError'));
    await enable();
    expect(notices.error).toHaveBeenLastCalledWith(expect.stringContaining('navegador'), expect.any(String));
  });
});
