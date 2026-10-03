// =============================================================================
// Star Grow OS · Geometría de gráficas
// -----------------------------------------------------------------------------
// Cálculo puro de las coordenadas de una gráfica: escalas del eje, puntos de la
// serie y trazos (línea suave y área). Sin DOM y sin estado: la misma entrada da
// siempre la misma salida, así que se prueba sin renderizar nada.
//
// Convenio de coordenadas: el área de dibujo es un cuadrado lógico de 0 a 100.
// El eje X crece hacia la derecha y el eje Y HACIA ABAJO (como el SVG); por eso
// un valor alto da una `y` pequeña. En el HTML se usa `bottom` con `percent`,
// que es la altura medida desde la base.
// =============================================================================

/** Factores "redondos" admitidos para las divisiones del eje (con sus potencias). */
const NICE_FACTORS = [1, 2, 2.5, 3, 4, 5, 10];

/** Divisiones del eje vertical cuando la gráfica no pide otra cosa. */
export const MAX_AXIS_STEPS = 4;

/** Tensión de la curva suave (Catmull-Rom): valores altos exageran el trazo. */
const CURVE_TENSION = 0.2;

/** Peso mínimo de un punto para etiquetarlo, como fracción del máximo. */
const LABEL_WEIGHT = 0.35;

/** Máximo de etiquetas de valor: por encima, la gráfica se satura. */
const MAX_VALUE_LABELS = 5;

/** División del eje vertical. */
export interface ChartTick {
  readonly value: number;
  readonly label: string;
  /** Altura sobre la base, en % (0 = base, 100 = techo). */
  readonly percent: number;
}

/** Punto de la serie situado en el área de dibujo. */
export interface ChartPoint {
  /** Posición horizontal, en % del ancho. */
  readonly x: number;
  /** Posición vertical en coordenadas SVG, en % del alto (0 = arriba). */
  readonly y: number;
  /** Altura sobre la base, en % (lo que usa `bottom` en CSS). */
  readonly percent: number;
  readonly value: number;
  /** Se etiqueta el valor sobre el punto (los menores van al tooltip nativo). */
  readonly labelled: boolean;
}

/**
 * Divisiones del eje vertical para un máximo de datos.
 *
 * El techo se redondea a un paso "legible" (1, 2, 3, 4, 5 y sus múltiplos) para
 * que las etiquetas sean números reconocibles. Sin datos devuelve un eje de una
 * unidad: la gráfica se dibuja vacía, nunca rota.
 */
export function axisTicks(maxValue: number, steps = MAX_AXIS_STEPS): readonly ChartTick[] {
  const divisions = Math.max(1, Math.round(steps));
  const maximum = niceMaximum(maxValue, divisions);
  const ticks: ChartTick[] = [];

  for (let index = 0; index <= divisions; index += 1) {
    const value = (maximum / divisions) * index;

    ticks.push({
      value,
      label: formatAxisValue(value),
      percent: (index / divisions) * 100,
    });
  }

  return ticks;
}

/** Techo del eje: el menor múltiplo "legible" que cubre el máximo de los datos. */
export function niceMaximum(maxValue: number, steps: number): number {
  if (!Number.isFinite(maxValue) || maxValue <= 0) {
    return steps;
  }

  return niceStep(maxValue / steps) * steps;
}

/** Convierte los valores de la serie en puntos del área de dibujo. */
export function plotPoints(values: readonly number[], maximum: number): readonly ChartPoint[] {
  const lastIndex = values.length - 1;
  const labelled = new Set(labelledIndexes(values));

  return values.map((value, index) => {
    const percent = maximum > 0 ? (value / maximum) * 100 : 0;

    return {
      x: lastIndex <= 0 ? 50 : (index / lastIndex) * 100,
      y: 100 - percent,
      percent,
      value,
      labelled: labelled.has(index),
    };
  });
}

/**
 * Índices que llevan etiqueta de valor.
 *
 * Se etiquetan los puntos con peso (≥ 35 % del máximo) y, si aun así hay
 * demasiados, se toma uno de cada dos: la serie se sigue leyendo sin llenar la
 * gráfica de números. El resto de valores queda en el tooltip nativo del punto.
 */
export function labelledIndexes(
  values: readonly number[],
  maxLabels = MAX_VALUE_LABELS,
): readonly number[] {
  const maximum = values.reduce((top, value) => (value > top ? value : top), 0);

  if (maximum <= 0) {
    return [];
  }

  const candidates = values
    .map((value, index) => (value >= maximum * LABEL_WEIGHT ? index : -1))
    .filter((index) => index >= 0);

  if (candidates.length <= maxLabels) {
    return candidates;
  }

  const stride = Math.ceil(candidates.length / maxLabels);

  return candidates.filter((_, position) => position % stride === 0);
}

/**
 * Trazo suave que pasa por todos los puntos (Catmull-Rom convertido a curvas
 * Bézier). La componente vertical de los puntos de control se limita al tramo
 * entre los dos puntos que une, de modo que la curva nunca sobrepasa el dato:
 * el trazo acompaña a la serie, no la exagera.
 */
export function smoothPath(points: readonly ChartPoint[]): string {
  const first = points[0];

  if (!first) {
    return '';
  }

  if (points.length === 1) {
    return `M ${round(first.x)} ${round(first.y)}`;
  }

  let path = `M ${round(first.x)} ${round(first.y)}`;

  for (let index = 0; index < points.length - 1; index += 1) {
    const previous = points[index - 1] ?? points[index];
    const current = points[index];
    const next = points[index + 1];
    const after = points[index + 2] ?? next;

    if (!previous || !current || !next || !after) {
      continue;
    }

    const firstControlY = clampBetween(
      current.y + (next.y - previous.y) * CURVE_TENSION,
      current.y,
      next.y,
    );
    const secondControlY = clampBetween(
      next.y - (after.y - current.y) * CURVE_TENSION,
      current.y,
      next.y,
    );

    path +=
      ` C ${round(current.x + (next.x - previous.x) * CURVE_TENSION)} ${round(firstControlY)}` +
      ` ${round(next.x - (after.x - current.x) * CURVE_TENSION)} ${round(secondControlY)}` +
      ` ${round(next.x)} ${round(next.y)}`;
  }

  return path;
}

/** Trazo cerrado contra la base: el relleno del área bajo la serie. */
export function areaPath(points: readonly ChartPoint[], baseline = 100): string {
  const line = smoothPath(points);
  const first = points[0];
  const last = points[points.length - 1];

  if (line.length === 0 || !first || !last) {
    return '';
  }

  return `${line} L ${round(last.x)} ${baseline} L ${round(first.x)} ${baseline} Z`;
}

/** Paso del eje: el primer valor "legible" que cubre el paso bruto. */
function niceStep(raw: number): number {
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const normalized = raw / magnitude;
  const factor = NICE_FACTORS.find((candidate) => normalized <= candidate) ?? 10;

  return factor * magnitude;
}

/** Etiqueta del eje: sin decimales innecesarios y sin separador de millares. */
function formatAxisValue(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/** Redondeo a dos decimales: al trazo le basta y el `d` queda legible. */
function round(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Mantiene un valor dentro del tramo entre dos puntos. */
function clampBetween(value: number, from: number, to: number): number {
  return Math.min(Math.max(value, Math.min(from, to)), Math.max(from, to));
}

