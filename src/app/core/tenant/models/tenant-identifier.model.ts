/** Origen de la resolución del identificador de tenant. */
export type TenantIdentifierSource = 'hostname' | 'query' | 'default';

/**
 * Resultado de resolver a qué tenant pertenece la solicitud.
 *
 * Es un identificador, no la configuración: la configuración se carga después
 * a través de `TenantGateway`.
 */
export interface TenantIdentifier {
  /** Slug del tenant; `null` si el host no permite determinarlo. */
  readonly slug: string | null;
  /** Host desde el que se resolvió (diagnóstico y logging). */
  readonly host: string | null;
  readonly source: TenantIdentifierSource;
}
