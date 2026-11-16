import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Chart } from 'chart.js';

import { buildChartOptions, datasetColors, toChartData } from './chart-options';
import type { ResolvedChartDataset } from './chart-options';
import { formatChartValue } from './chart-options';
import { registerCharts } from './chart.register';
import { readChartPalette, resolveCssColors } from './chart-theme';
import type { SgChartDataset, SgChartLegend, SgChartSummaryRow, SgChartType } from './chart.model';

/**
 * Gráfica estándar de Star Grow OS (Chart.js).
 *
 * Cualquier visualización nueva debe usar este componente. No se dibujan series
 * con SVG o CSS, ni se añade otra librería de gráficas: el módulo prepara datos
 * reales (`labels` + `datasets`) y elige el tipo (`line`, `bar` o `doughnut`).
 *
 * El componente resuelve los tokens de color en runtime (modo claro, oscuro y
 * branding), adapta el lienzo al contenedor y cubre carga, vacío y lectura
 * accesible. La geometría, los tooltips, la leyenda y las escalas los resuelve
 * Chart.js.
 */
@Component({
  selector: 'sg-chart',
  templateUrl: './sg-chart.component.html',
  styleUrl: './sg-chart.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[style.--sg-chart-height]': 'height()',
  },
})
export class SgChartComponent {
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly destroyRef = inject(DestroyRef);
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  /** Cambia cuando el tema o el branding reescriben los tokens del documento. */
  private readonly themeVersion = signal(0);

  private chart: Chart | null = null;

  readonly type = input.required<SgChartType>();
  readonly labels = input.required<readonly string[]>();
  readonly datasets = input.required<readonly SgChartDataset[]>();
  readonly ariaLabel = input.required<string>();
  /** Fuerza el estado vacío (por ejemplo, una serie todavía no calculada). */
  readonly empty = input(false);
  readonly emptyMessage = input('No hay datos para mostrar.');
  readonly loading = input(false);
  readonly loadingMessage = input('Cargando gráfica…');
  /** `y` dibuja barras horizontales: las etiquetas largas caben en móvil. */
  readonly indexAxis = input<'x' | 'y'>('x');
  readonly legend = input<SgChartLegend>('series');
  readonly locale = input('es');
  /** Alto del área de dibujo. En móvil el contenedor manda el ancho. */
  readonly height = input('14rem');

  protected readonly showEmpty = computed(
    () =>
      this.empty() ||
      this.labels().length === 0 ||
      this.datasets().every((dataset) => dataset.data.length === 0),
  );

  /** Lectura de la serie para tecnologías de asistencia (el lienzo es una imagen). */
  protected readonly summaryRows = computed<readonly SgChartSummaryRow[]>(() => {
    const labels = this.labels();
    const several = this.datasets().length > 1;

    return this.datasets().flatMap((dataset) =>
      dataset.data.map((value, index) => ({
        label: several
          ? `${labels[index] ?? dataset.label} · ${dataset.label}`
          : (labels[index] ?? dataset.label),
        value: formatChartValue(value, this.locale()),
      })),
    );
  });

  constructor() {
    registerCharts();

    const documentElement = this.host.nativeElement.ownerDocument.documentElement;
    const observer = new MutationObserver(() => {
      this.themeVersion.update((version) => version + 1);
    });

    observer.observe(documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'style'],
    });

    this.destroyRef.onDestroy(() => {
      observer.disconnect();
      this.destroyChart();
    });

    effect(() => {
      const canvasRef = this.canvas();
      const type = this.type();
      const labels = this.labels();
      const datasets = this.datasets();
      const indexAxis = this.indexAxis();
      const legend = this.legend();
      const locale = this.locale();
      const hidden = this.loading() || this.showEmpty();

      this.themeVersion();

      untracked(() => {
        if (!canvasRef || hidden) {
          this.destroyChart();
          return;
        }

        this.paint(canvasRef.nativeElement, {
          type,
          labels,
          datasets,
          indexAxis,
          legend,
          locale,
        });
      });
    });
  }

  private paint(
    canvas: HTMLCanvasElement,
    source: {
      readonly type: SgChartType;
      readonly labels: readonly string[];
      readonly datasets: readonly SgChartDataset[];
      readonly indexAxis: 'x' | 'y';
      readonly legend: SgChartLegend;
      readonly locale: string;
    },
  ): void {
    const context = canvas.getContext('2d');

    if (!context) {
      return;
    }

    const host = this.host.nativeElement;
    const palette = readChartPalette(host);
    const resolved: readonly ResolvedChartDataset[] = source.datasets.map((dataset) => ({
      label: dataset.label,
      data: dataset.data,
      colors: resolveCssColors(datasetColors(dataset), host),
      fill: dataset.fill ?? source.type === 'line',
    }));
    const reduceMotion = host.ownerDocument.defaultView
      ?.matchMedia('(prefers-reduced-motion: reduce)')
      .matches;
    const options = buildChartOptions({
      type: source.type,
      indexAxis: source.indexAxis,
      legend: source.legend,
      locale: source.locale,
      palette,
      datasetCount: resolved.length,
    });

    if (reduceMotion && options.animation && typeof options.animation === 'object') {
      options.animation.duration = 0;
    }

    this.destroyChart();
    this.chart = new Chart(context, {
      type: source.type,
      data: toChartData(source.type, source.labels, resolved),
      options,
    });
  }

  private destroyChart(): void {
    this.chart?.destroy();
    this.chart = null;
  }
}
