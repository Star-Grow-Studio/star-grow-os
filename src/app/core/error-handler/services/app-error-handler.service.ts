import { Injectable, inject } from '@angular/core';

import { LoggerService } from '@core/error-handler/services/logger.service';
import { toAppError } from '@core/http/handlers/error-normalizer';
import { NotificationService } from '@core/notifications/services/notification.service';
import type { AppError } from '@shared/models/app-error.model';

/** Opciones del manejo de errores. */
export interface HandleErrorOptions {
  /** Evita mostrar la notificación al usuario (el error se sigue registrando). */
  readonly silent?: boolean;
}

/**
 * Estrategia centralizada de errores.
 *
 * Único punto que decide qué se registra (detalle técnico) y qué se comunica
 * al usuario (mensaje seguro). Lo usan el interceptor de errores y el
 * `ErrorHandler` global.
 */
@Injectable({ providedIn: 'root' })
export class AppErrorHandlerService {
  private readonly logger = inject(LoggerService);
  private readonly notifications = inject(NotificationService);

  /** Normaliza, registra y notifica un error. Devuelve el `AppError` resultante. */
  handle(error: unknown, options: HandleErrorOptions = {}): AppError {
    const appError = toAppError(error);

    this.logger.error(appError.technicalMessage, {
      kind: appError.kind,
      status: appError.status,
      code: appError.code,
      cause: appError.cause,
    });

    if (!options.silent) {
      this.notifications.error(appError.userMessage);
    }

    return appError;
  }
}
