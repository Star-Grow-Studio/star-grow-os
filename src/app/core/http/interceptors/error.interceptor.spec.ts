import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SessionService } from '@core/auth/services/session.service';
import { GlobalErrorHandlerService } from '@core/error-handler/services/global-error-handler.service';
import { LoggerService } from '@core/error-handler/services/logger.service';
import { NotificationService } from '@core/notifications/services/notification.service';
import { ConnectionService } from '@core/offline/connection.service';

import { errorInterceptor } from './error.interceptor';

describe('errorInterceptor', () => {
  const error = vi.fn();

  beforeEach(() => {
    error.mockClear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        GlobalErrorHandlerService,
        { provide: NotificationService, useValue: { error } },
        { provide: LoggerService, useValue: { error: vi.fn() } },
        { provide: SessionService, useValue: { clear: vi.fn() } },
        { provide: ConnectionService, useValue: { offline: () => false } },
      ],
    });
  });

  /** Falla la petición y deja que el error llegue al manejador global, como si nadie lo atendiera. */
  function fail(method: string, status: number): void {
    const global = TestBed.inject(GlobalErrorHandlerService);
    TestBed.inject(HttpClient)
      .request(method, '/x')
      .subscribe({ error: (e: unknown) => global.handleError(e) });
    TestBed.inject(HttpTestingController)
      .expectOne('/x')
      .flush({ message: 'Permisos insuficientes' }, { status, statusText: 'Error' });
  }

  it('no avisa cuando una pantalla consulta algo que los grupos no incluyen', () => {
    fail('GET', 403);
    expect(error).not.toHaveBeenCalled();
  });

  it('avisa una sola vez si lo denegado es una acción o la consulta falla por otra causa', () => {
    fail('POST', 403);
    expect(error).toHaveBeenCalledTimes(1);
    fail('GET', 500);
    expect(error).toHaveBeenCalledTimes(2);
  });
});
