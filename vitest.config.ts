import { defineConfig } from 'vitest/config';

/**
 * Configuración de Vitest usada por `ng test`.
 *
 * Angular inyecta por su cuenta el entorno (jsdom) y sus setup files de TestBed,
 * por lo que aquí sólo se ajustan opciones de ejecución. Se usa el pool de
 * `threads` porque el pool de procesos (`forks`) no arranca de forma fiable en
 * algunos entornos (CI/Windows), y los tests son de infraestructura, sin
 * necesidad de aislamiento por proceso.
 *
 * Se registra en `angular.json` con `runnerConfig`.
 */
export default defineConfig({
  test: {
    // Un único worker: los tests son de infraestructura y no necesitan repartirse
    // entre procesos, lo que evita contención durante el arranque.
    maxWorkers: 1,
    // El pool de procesos (`forks` es el valor por defecto en Vitest 4) no
    // arranca de forma fiable en Windows; se fija el de hilos.
    pool: 'threads',
  },
});
