import type { IconName } from '@shared/components/icon/icon-registry';

/**
 * Ítem de navegación.
 *
 * Modelo agnóstico (sin dependencias de tenant, rol ni feature) que consumen
 * los componentes de navegación de `shared` y construyen los layouts.
 *
 * El icono es obligatorio a propósito: la navegación es siempre reconocible
 * antes de leer la etiqueta (y es lo único visible cuando el sidebar está
 * colapsado).
 */
export interface NavItem {
  /** Identificador estable (usado como `track` en plantillas). */
  readonly id: string;
  /** Texto visible. */
  readonly label: string;
  /** Ruta absoluta o relativa soportada por el router. */
  readonly route: string;
  /** Icono del sistema asociado al ítem. */
  readonly icon: IconName;
  /** Fuerza comparación exacta de ruta para marcar el ítem como activo. */
  readonly exact?: boolean;
  /** Texto informativo corto (contadores, estado). */
  readonly badge?: string;
  /** Descripción breve: refuerza el significado cuando no hay etiqueta. */
  readonly description?: string;
  /** Parámetros de consulta opcionales para la navegación. */
  readonly queryParams?: Record<string, string>;
  /** Acción especial que intercepta la navegación automática estándar. */
  readonly action?: string;
  /**
   * Subsecciones del ítem. Cuando existen, el ítem se comporta como carpeta y
   * `route` pasa a ser el destino de su primer hijo.
   */
  readonly children?: readonly NavItem[];
}
