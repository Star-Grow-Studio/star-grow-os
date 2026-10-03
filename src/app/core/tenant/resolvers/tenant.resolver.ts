import { inject } from '@angular/core';
import type { ResolveFn } from '@angular/router';

import { LoggerService } from '@core/error-handler/services/logger.service';
import type { TenantConfig } from '@core/tenant/models/tenant-config.model';
import { TenantService } from '@core/tenant/services/tenant.service';

/**
 * Resolver de ruta que garantiza la configuración del tenant antes de activar
 * la vista.
 *
 * Se usa en rutas públicas (por ejemplo `/auth`) donde la marca del tenant es
 * deseable pero NO imprescindible: si la carga falla no se bloquea la navegación
 * y se devuelve `null` (la vista usa los valores por defecto de la plataforma).
 *
 * Para el área privada la garantía la da `tenantGuard`, que además redirige a
 * una vista de error si el tenant no está disponible.
 */
export const tenantResolver: ResolveFn<TenantConfig | null> = async () => {
  const tenantService = inject(TenantService);
  const logger = inject(LoggerService);

  try {
    await tenantService.loadTenant();

    return tenantService.config();
  } catch (error) {
    logger.warn('No se pudo cargar la marca del tenant en una ruta pública.', error);

    return null;
  }
};
