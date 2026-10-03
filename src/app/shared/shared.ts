// =============================================================================
// Star Grow OS · Punto de entrada de `shared`
// -----------------------------------------------------------------------------
// `shared` sólo contiene elementos reutilizables y agnósticos del negocio.
// Regla: `shared` NUNCA importa de `features`, `layouts` ni `core`.
//
// Se exporta mediante barrels de carpeta (no un barrel único gigante) para
// evitar dependencias circulares y mantener los imports explícitos.
// =============================================================================

export * from './components';
export * from './models';
export * from './constants';
export * from './utils';
