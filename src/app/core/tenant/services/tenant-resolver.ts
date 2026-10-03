import type { TenantIdentifier } from '@core/tenant/models/tenant-identifier.model';

/**
 * Estrategia de resolución del tenant de la sesión actual.
 *
 * Se registra en `core.providers.ts` según `AppConfig.tenant.strategy`.
 * Gracias a esta abstracción, la aplicación nunca depende directamente de
 * `window.location`: sólo la implementación concreta lo consulta.
 *
 * Es asíncrona a propósito: permitiría en el futuro resolver el tenant desde
 * una API o desde un claim del token sin cambiar a los consumidores.
 */
export abstract class TenantResolver {
  abstract resolve(): Promise<TenantIdentifier>;
}
