import type { Observable } from 'rxjs';

import type { TenantConfig } from '@core/tenant/models/tenant-config.model';
import type { TenantIdentifier } from '@core/tenant/models/tenant-identifier.model';

/**
 * Puerto de acceso a la configuración del tenant.
 *
 * Abstrae el origen de los datos para poder cambiar de implementación sin
 * tocar el resto de la aplicación:
 * - `HttpTenantGateway`: API real (NestJS), implementación por defecto.
 * - `MockTenantGateway`: datos simulados, sólo para desarrollo.
 */
export abstract class TenantGateway {
  abstract loadConfig(identifier: TenantIdentifier): Observable<TenantConfig>;
}
