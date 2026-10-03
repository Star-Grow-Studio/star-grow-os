import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Aspecto de la superficie. */
export type CardVariant = 'plain' | 'outlined' | 'elevated' | 'interactive';
/** Densidad interna. */
export type CardPadding = 'none' | 'sm' | 'md' | 'lg';

const PADDING_CLASS: Readonly<Record<CardPadding, string>> = {
  none: 'sg-card--flush',
  sm: 'sg-card--pad-sm',
  md: 'sg-card--pad-md',
  lg: 'sg-card--pad-lg',
};

/**
 * Superficie base del design system.
 *
 * Agrupa información relacionada con borde muy suave, radio generoso y sombra
 * difusa. `interactive` añade elevación y desplazamiento al pasar el cursor
 * (para cards accionables).
 */
@Component({
  selector: 'sg-card',
  template: `
    @if (title()) {
      <header class="sg-card__header">
        <div class="sg-card__titles">
          <h3 class="sg-card__title">{{ title() }}</h3>

          @if (description()) {
            <p class="sg-card__description">{{ description() }}</p>
          }
        </div>

        <div class="sg-card__header-actions">
          <ng-content select="[sgCardActions]" />
        </div>
      </header>
    }

    <div class="sg-card__body">
      <ng-content />
    </div>

    <div class="sg-card__footer">
      <ng-content select="[sgCardFooter]" />
    </div>
  `,
  host: { '[class]': 'hostClass()' },
  styleUrl: './card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CardComponent {
  readonly variant = input<CardVariant>('outlined');
  readonly padding = input<CardPadding>('md');
  readonly title = input<string | undefined>();
  readonly description = input<string | undefined>();

  protected readonly hostClass = computed(
    () => `sg-card sg-card--${this.variant()} ${PADDING_CLASS[this.padding()]}`,
  );
}
