import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { CardComponent } from '@shared/components/card/card.component';
import { RevealDirective } from '@shared/directives/reveal.directive';

import { MAX_AXIS_STEPS, axisTicks, niceMaximum } from '../../models/chart.util';
import type { DashboardProjectStatusCounts } from '../../models/dashboard.model';
import { PROJECT_STATUS_SERIES, barFill } from '../../models/dashboard.presentation';

/** Divisiones mínimas del eje: con recuentos pequeños, el eje va en enteros. */
const MIN_AXIS_STEPS = 1;

/**
 * Estado del portafolio por fases.
 *
 * Un recuento, no una serie temporal: barras verticales comparables de un
 * vistazo, con la leyenda al pie. Las barras crecen desde la base y su valor
 * entra justo después; la animación se ejecuta una sola vez, al aparecer la
 * tarjeta en el viewport.
 */
@Component({
  selector: 'sg-project-status-chart',
  imports: [CardComponent],
  templateUrl: './project-status-chart.component.html',
  styleUrl: './project-status-chart.component.scss',
  hostDirectives: [RevealDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectStatusChartComponent {
  readonly status = input.required<DashboardProjectStatusCounts>();

  protected readonly ticks = computed(() =>
    axisTicks(this.total(), this.axisSteps()),
  );

  /** Categorías con su altura, su color y su lectura. */
  protected readonly bars = computed(() => {
    const counts = this.status();
    const maximum = niceMaximum(this.total(), this.axisSteps());

    return PROJECT_STATUS_SERIES.map((series) => {
      const value = counts[series.key];

      return {
        ...series,
        value,
        percent: maximum > 0 ? (value / maximum) * 100 : 0,
        fill: barFill(series.tone),
      };
    });
  });

  /** Lectura accesible: la gráfica se expone como una imagen con su resumen. */
  protected readonly summary = computed(() =>
    this.bars()
      .map((bar) => `${bar.label} ${bar.value}`)
      .join(', '),
  );

  /**
   * Divisiones del eje: los recuentos son enteros, así que el número de tramos
   * se limita al valor mayor para que las etiquetas no salgan con decimales.
   */
  private readonly axisSteps = computed(() =>
    Math.min(Math.max(MIN_AXIS_STEPS, Math.floor(this.total())), MAX_AXIS_STEPS),
  );

  /** Mayor recuento del portafolio (0 si todavía no hay proyectos). */
  private readonly total = computed(() => {
    const counts = this.status();

    return PROJECT_STATUS_SERIES.reduce((top, series) => Math.max(top, counts[series.key]), 0);
  });
}
