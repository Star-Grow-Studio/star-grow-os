import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { IconComponent } from '@shared/components/icon/icon.component';
import type { IconName } from '@shared/components/icon/icon-registry';

/** Tono semántico de una métrica. */
export type StatTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info';

/** Sentido de la variación de una métrica. */
export type StatTrendDirection = 'up' | 'down' | 'flat';

/** Variación respecto al periodo anterior («+3 este mes»). */
export interface StatTrend {
  readonly label: string;
  readonly direction: StatTrendDirection;
}

const TREND_ICONS: Readonly<Record<StatTrendDirection, IconName | null>> = {
  up: 'trend-up',
  down: 'trend-down',
  flat: null,
};

/**
 * Métrica de cabecera.
 *
 * Pensada para leerse de un vistazo: icono tonalizado, etiqueta corta, cifra
 * protagonista y —si aporta contexto— la variación del periodo. El estado nunca
 * depende sólo del color: la variación lleva signo y texto.
 */
@Component({
  selector: 'sg-stat-card',
  imports: [IconComponent],
  templateUrl: './stat-card.component.html',
  styleUrl: './stat-card.component.scss',
  host: { '[class]': 'hostClass()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
  readonly icon = input.required<IconName>();
  readonly tone = input<StatTone>('neutral');
  /** Nota al pie: contexto de la cifra (alcance, periodo…). */
  readonly hint = input<string | undefined>();
  readonly trend = input<StatTrend | undefined>();

  protected readonly hostClass = computed(() => `sg-stat sg-stat--${this.tone()}`);
  protected readonly trendIcon = computed<IconName | null>(() => {
    const trend = this.trend();

    return trend ? TREND_ICONS[trend.direction] : null;
  });
}
