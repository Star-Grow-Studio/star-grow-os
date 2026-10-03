import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { CardComponent } from '@shared/components/card/card.component';
import { RevealDirective } from '@shared/directives/reveal.directive';
import { createFieldId } from '@shared/utils/id.util';

import {
  MAX_AXIS_STEPS,
  areaPath,
  axisTicks,
  niceMaximum,
  plotPoints,
  smoothPath,
} from '../../models/chart.util';
import type { DashboardProductivity } from '../../models/dashboard.model';
import { productivityToneAt } from '../../models/dashboard.presentation';

/**
 * Productividad del equipo en el periodo.
 *
 * Serie temporal de una sola medida: una línea suave con su área y un punto por
 * día. Se etiquetan los valores con peso y el resto queda en el tooltip nativo
 * del punto, de modo que la cifra se lee de un vistazo sin saturar la gráfica.
 *
 * La entrada es intencionadamente suave y se ejecuta una única vez, cuando la
 * tarjeta aparece en el viewport: el trazo se dibuja de izquierda a derecha y
 * después entran los puntos y las etiquetas (ver `_charts.scss` y
 * `styles/_motion.scss`).
 */
@Component({
  selector: 'sg-productivity-chart',
  imports: [CardComponent],
  templateUrl: './productivity-chart.component.html',
  styleUrl: './productivity-chart.component.scss',
  hostDirectives: [RevealDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductivityChartComponent {
  readonly productivity = input.required<DashboardProductivity>();

  /** Identificador del recorte que revela la serie (los `id` son globales). */
  protected readonly clipId = createFieldId('productivity');

  /** Divisiones del eje: techo redondeado a un paso legible. */
  protected readonly ticks = computed(() => axisTicks(maximumValue(this.values()), MAX_AXIS_STEPS));

  /** Puntos del área de dibujo, con su etiqueta, su valor y su color. */
  protected readonly points = computed(() => {
    const sources = this.productivity().points;
    const maximum = niceMaximum(maximumValue(this.values()), MAX_AXIS_STEPS);

    return plotPoints(this.values(), maximum).map((point, index) => ({
      ...point,
      label: sources[index]?.label ?? '',
      tone: productivityToneAt(index),
    }));
  });

  protected readonly line = computed(() => smoothPath(this.points()));
  protected readonly area = computed(() => areaPath(this.points()));

  /** Lectura accesible: la gráfica se expone como una imagen con su resumen. */
  protected readonly summary = computed(() =>
    this.productivity()
      .points.map((point) => `${point.label} ${point.value}`)
      .join(', '),
  );

  private readonly values = computed(() => this.productivity().points.map((point) => point.value));
}

/** Mayor valor de la serie (0 si todavía no hay datos). */
function maximumValue(values: readonly number[]): number {
  return values.reduce((top, value) => (value > top ? value : top), 0);
}
