/**
 * Tema de Chart.js leído de los tokens CSS en runtime.
 *
 * Chart.js no entiende `var(--color-*)` ni `color-mix()`. Estas funciones
 * resuelven el color computado del documento, así que el modo claro, el oscuro
 * y el branding del tenant llegan a la gráfica sin colores literales.
 */

/** Colores y tipografía ya resueltos para las opciones de Chart.js. */
export interface ChartPalette {
  readonly grid: string;
  readonly axis: string;
  readonly text: string;
  readonly tooltipBackground: string;
  readonly tooltipTitle: string;
  readonly tooltipBody: string;
  readonly border: string;
  readonly fontFamily: string;
}

const FALLBACK_FONT = 'Inter, system-ui, sans-serif';

/** Lee un token CSS y lo devuelve como color computado (`rgb(...)`). */
export function resolveCssColor(source: string, host: HTMLElement): string {
  const [color] = resolveCssColors([source], host);

  return color ?? source;
}

/** Resuelve varios colores con una sola sonda en el DOM. */
export function resolveCssColors(sources: readonly string[], host: HTMLElement): readonly string[] {
  const probe = host.ownerDocument.createElement('span');

  probe.setAttribute('aria-hidden', 'true');
  probe.style.position = 'absolute';
  probe.style.pointerEvents = 'none';
  host.append(probe);

  const colors = sources.map((source) => {
    probe.style.color = source;

    return getComputedStyle(probe).color || source;
  });

  probe.remove();

  return colors;
}

/** Aplica transparencia a un color `rgb()` / `rgba()` ya computado. */
export function withAlpha(color: string, alpha: number): string {
  const match = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/.exec(color);

  if (!match) {
    return color;
  }

  return `rgba(${match[1]}, ${match[2]}, ${match[3]}, ${alpha})`;
}

/** Paleta de la gráfica a partir de los tokens activos en el documento. */
export function readChartPalette(host: HTMLElement): ChartPalette {
  const [grid, axis, text, tooltipBackground, tooltipTitle, tooltipBody, border] = resolveCssColors(
    [
      'var(--color-chart-grid)',
      'var(--color-chart-axis)',
      'var(--color-text)',
      'var(--color-surface-elevated)',
      'var(--color-text-strong)',
      'var(--color-text)',
      'var(--color-border)',
    ],
    host,
  );
  const fontFamily =
    getComputedStyle(host.ownerDocument.documentElement)
      .getPropertyValue('--font-family-base')
      .trim() || FALLBACK_FONT;

  return {
    grid: grid ?? 'rgba(0, 0, 0, 0.08)',
    axis: axis ?? 'rgba(0, 0, 0, 0.45)',
    text: text ?? 'rgba(0, 0, 0, 0.7)',
    tooltipBackground: tooltipBackground ?? 'rgb(255, 255, 255)',
    tooltipTitle: tooltipTitle ?? 'rgb(0, 0, 0)',
    tooltipBody: tooltipBody ?? 'rgba(0, 0, 0, 0.7)',
    border: border ?? 'rgba(0, 0, 0, 0.08)',
    fontFamily,
  };
}
