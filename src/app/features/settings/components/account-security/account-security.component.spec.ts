import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { ApiService } from '@core/http/api.service';
import { NotificationService } from '@core/notifications/services/notification.service';

import { AccountSecurityComponent, describeDevice, deviceIcon } from './account-security.component';

describe('AccountSecurityComponent', () => {
  it('lista las sesiones y activa los dos pasos mostrando los códigos', async () => {
    const api = {
      get: vi.fn((path: string) =>
        of(
          path === '/auth/2fa'
            ? { enabled: false, recoveryCodesLeft: 0 }
            : [{ id: 's1', userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/140', ip: '10.0.0.1', lastActiveAt: '2026-12-16T12:00:00Z', current: true }],
        ),
      ),
      post: vi.fn((path: string) =>
        of(path.endsWith('setup') ? { qr: 'data:image/png;base64,x', secret: 'ABC' } : { recoveryCodes: ['aaaa1111'] }),
      ),
      delete: vi.fn(() => of(undefined)),
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: ApiService, useValue: api },
        { provide: NotificationService, useValue: { error: vi.fn() } },
      ],
    });
    const fixture = TestBed.createComponent(AccountSecurityComponent);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.textContent).toContain('Chrome en Windows');

    const component = fixture.componentInstance;
    component.open('password');
    component.password = 'clave';
    component.start();
    component.code = '123456';
    component.confirm();
    await fixture.whenStable();
    expect(api.post).toHaveBeenCalledWith('/auth/2fa/enable', { code: '123456' }, expect.anything());
    expect(root.textContent).toContain('aaaa1111');
  });

  it('reconoce el dispositivo', () => {
    expect(describeDevice('Mozilla/5.0 (iPhone) Safari/605')).toBe('Safari en iOS');
    expect(describeDevice(null)).toBe('Dispositivo desconocido');
    expect(deviceIcon('Mozilla/5.0 (iPhone) Safari/605')).toBe('smartphone');
    expect(deviceIcon('Mozilla/5.0 (Linux; Android 14) Chrome/140 Mobile Safari')).toBe('smartphone');
    expect(deviceIcon('Mozilla/5.0 (Linux; Android 14; SM-X200) Chrome/140 Safari')).toBe('tablet');
    expect(deviceIcon('Mozilla/5.0 (Windows NT 10.0) Chrome/140')).toBe('monitor');
    expect(deviceIcon(null)).toBe('globe');
  });
});
