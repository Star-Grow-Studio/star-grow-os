import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { SgChartComponent, type SgChartDataset } from '@shared/charts';
import { CardComponent } from '@shared/components/card/card.component';
import { RevealDirective } from '@shared/directives/reveal.directive';

import type { DashboardCompliance } from '../../models/dashboard.model';
import { COMPLIANCE_SERIES } from '../../models/dashboard.presentation';

/**
 * Cumplimiento de lo que vencía en el periodo.
 *
 * Responde a «¿estamos cerrando a tiempo?»: el porcentaje a tiempo encabeza y
 * la dona reparte a tiempo, con retraso, vencidas y en plazo. Sigue al
 * periodo y a los filtros del panel, así que cambia con el trabajo diario.
 */
@Component({
  selector: 'sg-compliance-chart',
  imports: [CardComponent, SgChartComponent],
  templateUrl: './compliance-chart.component.html',
  styleUrl: './compliance-chart.component.scss',
  hostDirectives: [RevealDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ComplianceChartComponent {
  readonly compliance = input.required<DashboardCompliance>();

  protected readonly labels = computed(() => COMPLIANCE_SERIES.map((series) => series.label));

  protected readonly datasets = computed<readonly SgChartDataset[]>(() => [
    {
      label: 'Asignaciones',
      data: COMPLIANCE_SERIES.map((series) => this.compliance()[series.key]),
      color: COMPLIANCE_SERIES.map((series) => series.tone),
    },
  ]);

  protected readonly empty = computed(() => this.compliance().total === 0);

  /** Tono del porcentaje: verde desde 90 %, ámbar desde 70 %, rojo por debajo. */
  protected readonly rateTone = computed(() => {
    const rate = this.compliance().rate;
    if (rate === null) return 'neutral';
    return rate >= 90 ? 'success' : rate >= 70 ? 'warning' : 'danger';
  });

  protected readonly settled = computed(() => {
    const { onTime, late, overdue } = this.compliance();
    return onTime + late + overdue;
  });

  /** Lectura accesible: la gráfica se expone como una imagen con su resumen. */
  protected readonly summary = computed(() => {
    const counts = this.compliance();
    return COMPLIANCE_SERIES.map((series) => `${series.label} ${counts[series.key]}`).join(', ');
  });
}
