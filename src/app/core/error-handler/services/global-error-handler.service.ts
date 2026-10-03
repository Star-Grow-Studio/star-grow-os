import { ErrorHandler, Injectable, inject } from '@angular/core';

import { AppErrorHandlerService } from '@core/error-handler/services/app-error-handler.service';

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
    this.errorHandler.handle(error);
  }
}
