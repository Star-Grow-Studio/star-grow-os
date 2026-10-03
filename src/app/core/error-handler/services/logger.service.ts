import { Injectable, inject } from '@angular/core';

import type { LogLevel } from '@core/config/models/app-config.model';
import { AppConfigService } from '@core/config/services/app-config.service';

/** Prioridad relativa de cada nivel de log. */
const LOG_PRIORITY: Readonly<Record<LogLevel, number>> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: 100,
};

const LOG_PREFIX = '[Star Grow OS]';

/**
 * Logging centralizado.
 *
 * Respeta la configuración del entorno (`AppConfig.logging`), de modo que en
 * producción no se filtra información técnica a la consola. Ningún servicio
 * debe llamar a `console` directamente.
 */
@Injectable({ providedIn: 'root' })
export class LoggerService {
  private readonly config = inject(AppConfigService);

  debug(message: string, context?: unknown): void {
    this.write('debug', message, context);
  }

  info(message: string, context?: unknown): void {
    this.write('info', message, context);
  }

  warn(message: string, context?: unknown): void {
    this.write('warn', message, context);
  }

  error(message: string, context?: unknown): void {
    this.write('error', message, context);
  }

  private write(level: Exclude<LogLevel, 'silent'>, message: string, context?: unknown): void {
    const { level: minimum, enableConsole } = this.config.logging;

    if (!enableConsole || LOG_PRIORITY[level] < LOG_PRIORITY[minimum]) {
      return;
    }

    switch (level) {
      case 'debug':
        console.debug(LOG_PREFIX, message, context ?? '');
        break;
      case 'info':
        console.info(LOG_PREFIX, message, context ?? '');
        break;
      case 'warn':
        console.warn(LOG_PREFIX, message, context ?? '');
        break;
      case 'error':
        console.error(LOG_PREFIX, message, context ?? '');
        break;
    }
  }
}
