/**
 * Contrato de datos de las gráficas de Star Grow OS.
 *
 * Chart.js es la librería estándar de visualización. Los módulos no dibujan
 * series a mano ni incorporan otra librería: preparan etiquetas y series y las
 * entregan a `sg-chart`.
 */

/** Tipos admitidos. Cada uno cubre una lectura distinta de los datos. */
export type SgChartType = 'line' | 'bar' | 'doughnut';

/**
 * Leyenda.
 * - `series`: una entrada por dataset (series temporales, comparaciones).
 * - `items`: una entrada por categoría, cuando cada punto tiene su color.
 */
export type SgChartLegend = 'series' | 'items';

/** Serie lista para Chart.js. Los colores pueden ser tokens CSS (`var(--color-*)`). */
export interface SgChartDataset {
  readonly label: string;
  readonly data: readonly number[];
  /** Un color para toda la serie, o uno por punto. */
  readonly color: string | readonly string[];
  /** Rellena el área bajo la serie (sólo tiene efecto en líneas). */
  readonly fill?: boolean;
}

/** Fila de la lectura accesible que acompaña al lienzo. */
export interface SgChartSummaryRow {
  readonly label: string;
  readonly value: string;
}
