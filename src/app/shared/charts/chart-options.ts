import type { ChartData, ChartOptions, TooltipItem } from 'chart.js';

import { withAlpha } from './chart-theme';
import type { ChartPalette } from './chart-theme';
import type { SgChartDataset, SgChartLegend, SgChartType } from './chart.model';

/** Datos ya resueltos a colores que Chart.js puede pintar. */
export interface ResolvedChartDataset {
  readonly label: string;
  readonly data: readonly number[];
  readonly colors: readonly string[];
  readonly fill: boolean;
}

const FONT_SIZE = 12;
const POINT_RADIUS = 4;

/** Formatea un valor con el idioma de la gráfica (cifras reales, sin adornos). */
export function formatChartValue(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value);
}

/** Convierte las series del contrato en datasets de Chart.js. */
export function toChartData(
  type: SgChartType,
  labels: readonly string[],
  datasets: readonly ResolvedChartDataset[],
): ChartData {
  return {
    labels: [...labels],
    datasets: datasets.map((dataset) => {
      const primary = dataset.colors[0] ?? 'rgb(97, 85, 229)';
      const perPoint = dataset.colors.length > 1;

      return {
        label: dataset.label,
        data: [...dataset.data],
        borderColor: perPoint ? [...dataset.colors] : primary,
        backgroundColor: perPoint
          ? dataset.colors.map((color) => (type === 'line' ? color : withAlpha(color, 0.88)))
          : type === 'line'
            ? withAlpha(primary, 0.18)
            : withAlpha(primary, 0.88),
        fill: type === 'line' && dataset.fill,
        tension: 0.35,
        borderWidth: type === 'line' ? 2 : 0,
        pointRadius: type === 'line' ? POINT_RADIUS : 0,
        pointHoverRadius: type === 'line' ? 6 : 0,
        pointBackgroundColor: perPoint ? [...dataset.colors] : primary,
        pointBorderColor: perPoint ? [...dataset.colors] : primary,
        hoverBackgroundColor: perPoint
          ? [...dataset.colors]
          : type === 'line'
            ? withAlpha(primary, 0.28)
            : primary,
        borderRadius: type === 'bar' ? 6 : 0,
        borderSkipped: false,
        maxBarThickness: 28,
      };
    }),
  };
}

/** Opciones compartidas: tooltip, leyenda, ejes, animación y adaptación al contenedor. */
export function buildChartOptions(params: {
  readonly type: SgChartType;
  readonly indexAxis: 'x' | 'y';
  readonly legend: SgChartLegend;
  readonly locale: string;
  readonly palette: ChartPalette;
  readonly datasetCount: number;
}): ChartOptions {
  const { type, indexAxis, legend, locale, palette, datasetCount } = params;
  const cartesian = type !== 'doughnut';
  const format = (value: unknown): string =>
    typeof value === 'number' ? formatChartValue(value, locale) : String(value ?? '');

  return {
    responsive: true,
    maintainAspectRatio: false,
    locale,
    indexAxis,
    animation: { duration: 480, easing: 'easeOutQuart' },
    interaction: {
      mode: type === 'doughnut' ? 'nearest' : 'index',
      intersect: type === 'doughnut',
    },
    layout: { padding: { top: 4, right: 4, bottom: 0, left: 0 } },
    plugins: {
      legend: {
        display: legend === 'items' || datasetCount > 1 || type === 'doughnut',
        position: 'bottom',
        labels: {
          color: palette.axis,
          boxWidth: 8,
          boxHeight: 8,
          usePointStyle: true,
          pointStyle: 'circle',
          padding: 14,
          font: { family: palette.fontFamily, size: FONT_SIZE },
          generateLabels: (chart) => {
            if (legend !== 'items') {
              return chart.data.datasets.map((dataset, index) => ({
                text: String(dataset.label ?? ''),
                fillStyle: colorAt(dataset.borderColor, 0),
                strokeStyle: colorAt(dataset.borderColor, 0),
                fontColor: palette.axis,
                hidden: !chart.isDatasetVisible(index),
                datasetIndex: index,
                index,
              }));
            }

            const labels = chart.data.labels ?? [];
            const dataset = chart.data.datasets[0];

            return labels.map((label, index) => ({
              text: String(label),
              fillStyle: colorAt(dataset?.backgroundColor, index),
              strokeStyle: colorAt(dataset?.backgroundColor, index),
              fontColor: palette.axis,
              hidden: false,
              index,
              datasetIndex: 0,
            }));
          },
        },
      },
      tooltip: {
        backgroundColor: palette.tooltipBackground,
        titleColor: palette.tooltipTitle,
        bodyColor: palette.tooltipBody,
        borderColor: palette.border,
        borderWidth: 1,
        padding: 10,
        cornerRadius: 8,
        displayColors: true,
        titleFont: { family: palette.fontFamily, size: FONT_SIZE, weight: 600 },
        bodyFont: { family: palette.fontFamily, size: FONT_SIZE },
        callbacks: {
          label: (item: TooltipItem<SgChartType>) => {
            const value = typeof item.raw === 'number' ? item.raw : Number.NaN;

            return ` ${item.dataset.label ?? ''}: ${format(value)}`;
          },
        },
      },
    },
    scales: cartesian
      ? {
          x: axisOptions(indexAxis === 'x' ? 'category' : 'value', indexAxis !== 'y', palette, format),
          y: axisOptions(indexAxis === 'y' ? 'category' : 'value', indexAxis === 'y', palette, format),
        }
      : undefined,
  };
}

/** Normaliza el color declarado en una serie (token o lista de tokens). */
export function datasetColors(dataset: SgChartDataset): readonly string[] {
  return typeof dataset.color === 'string' ? [dataset.color] : dataset.color;
}

function axisOptions(
  kind: 'category' | 'value',
  hideGrid: boolean,
  palette: ChartPalette,
  format: (value: unknown) => string,
): NonNullable<ChartOptions['scales']>[string] {
  return {
    type: kind === 'category' ? 'category' : 'linear',
    beginAtZero: kind === 'value',
    grid: {
      display: !hideGrid,
      color: palette.grid,
      drawTicks: false,
    },
    border: { display: false },
    ticks: {
      color: palette.axis,
      padding: 8,
      maxRotation: 0,
      autoSkip: true,
      font: { family: palette.fontFamily, size: 11 },
      precision: kind === 'value' ? 0 : undefined,
      callback(this: { getLabelForValue: (value: number) => string }, value: string | number) {
        if (kind === 'category') {
          return this.getLabelForValue(Number(value));
        }

        return format(typeof value === 'number' ? value : Number(value));
      },
    },
  } as NonNullable<ChartOptions['scales']>[string];
}

function colorAt(source: unknown, index: number): string {
  if (Array.isArray(source)) {
    const color = source[index] ?? source[0];

    return typeof color === 'string' ? color : 'transparent';
  }

  return typeof source === 'string' ? source : 'transparent';
}
