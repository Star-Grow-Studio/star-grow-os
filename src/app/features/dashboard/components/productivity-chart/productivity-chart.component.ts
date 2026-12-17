import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { SgChartComponent, type SgChartDataset } from '@shared/charts';
import { CardComponent } from '@shared/components/card/card.component';
import { RevealDirective } from '@shared/directives/reveal.directive';

import type { DashboardProductivity } from '../../models/dashboard.model';

/**
 * Productividad del equipo en el periodo.
 *
 * Serie temporal: una línea con área. Los valores se leen en el tooltip y en
 * el resumen accesible; Chart.js calcula la escala y la adaptación al ancho.
 */
@Component({
  selector: 'sg-productivity-chart',
  imports: [CardComponent, SgChartComponent],
  templateUrl: './productivity-chart.component.html',
  styleUrl: './productivity-chart.component.scss',
  hostDirectives: [RevealDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductivityChartComponent {
  readonly productivity = input.required<DashboardProductivity>();
  readonly title = input('Productividad del equipo');

  protected readonly labels = computed(() => this.productivity().points.map((point) => point.label));

  protected readonly datasets = computed<readonly SgChartDataset[]>(() => [
    {
      label: 'Completadas',
      data: this.productivity().points.map((point) => point.value),
      color: 'var(--color-primary)',
      fill: true,
    },
  ]);

  protected readonly empty = computed(() => this.productivity().points.length === 0);

  /** Lectura accesible: la gráfica se expone como una imagen con su resumen. */
  protected readonly summary = computed(() =>
    this.productivity()
      .points.map((point) => `${point.label} ${point.value}`)
      .join(', '),
  );
}
