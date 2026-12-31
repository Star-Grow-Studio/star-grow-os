import { ErrorHandler, Injectable, inject } from '@angular/core';

import { AppErrorHandlerService } from '@core/error-handler/services/app-error-handler.service';
import { isAppError } from '@shared/models/app-error.model';

/**
 * `ErrorHandler` global de la aplicación.
 *
 * Captura los errores no controlados (plantillas, efectos, promesas no
 * gestionadas) y los envía a la estrategia centralizada. Evita que un error
 * inesperado rompa la interfaz o llegue sin formato al usuario.
 */
@Injectable()
export class GlobalErrorHandlerService implements ErrorHandler {
  private readonly errorHandler = inject(AppErrorHandlerService);

  handleError(error: unknown): void {
    // Lo que falla en una petición ya lo anunció, o decidió callarlo, el interceptor de errores.
    this.errorHandler.handle(error, { silent: isAppError(error) });
  }
}
