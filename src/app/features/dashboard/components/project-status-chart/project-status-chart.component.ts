import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { SgChartComponent, type SgChartDataset } from '@shared/charts';
import { CardComponent } from '@shared/components/card/card.component';
import { RevealDirective } from '@shared/directives/reveal.directive';

import type { DashboardProjectStatusCounts } from '../../models/dashboard.model';
import { PROJECT_STATUS_SERIES } from '../../models/dashboard.presentation';

/**
 * Estado del portafolio por fases.
 *
 * Recuentos comparables: barras horizontales para que las etiquetas largas
 * sigan legibles en móvil. Cada categoría conserva su color semántico.
 */
@Component({
  selector: 'sg-project-status-chart',
  imports: [CardComponent, SgChartComponent],
  templateUrl: './project-status-chart.component.html',
  styleUrl: './project-status-chart.component.scss',
  hostDirectives: [RevealDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectStatusChartComponent {
  readonly status = input.required<DashboardProjectStatusCounts>();

  protected readonly labels = computed(() => PROJECT_STATUS_SERIES.map((series) => series.label));

  protected readonly datasets = computed<readonly SgChartDataset[]>(() => [
    {
      label: 'Proyectos',
      data: PROJECT_STATUS_SERIES.map((series) => this.status()[series.key]),
      color: PROJECT_STATUS_SERIES.map((series) => series.tone),
    },
  ]);

  protected readonly empty = computed(() => this.datasets()[0]?.data.every((value) => value === 0) ?? true);

  /** Lectura accesible: la gráfica se expone como una imagen con su resumen. */
  protected readonly summary = computed(() => {
    const counts = this.status();

    return PROJECT_STATUS_SERIES.map((series) => `${series.label} ${counts[series.key]}`).join(', ');
  });
}
