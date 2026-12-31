import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { IconComponent } from '@shared/components/icon/icon.component';
import type { IconName } from '@shared/components/icon/icon-registry';

/**
 * Metric card modeled directly after the OPERA Figma dashboard design.
 * Full light and dark mode support via semantic CSS variables.
 */
@Component({
  selector: 'sg-opera-metric-card',
  standalone: true,
  imports: [IconComponent],
  template: `
    <div
      class="opera-metric"
      [class.opera-metric--primary]="isPrimary()"
    >
      <p class="opera-metric__label">{{ label() }}</p>
      <p class="opera-metric__value">{{ value() }}</p>
      <p class="opera-metric__hint">{{ hint() }}</p>

      <div class="opera-metric__icon-wrapper">
        <sg-icon [name]="icon()" [size]="20" />
      </div>
    </div>
  `,
  styles: `
    :host {
      display: block;
      width: 100%;
      min-width: 0;
      container-type: inline-size;
    }

    .opera-metric {
      position: relative;
      display: grid;
      // Todas las de una fila miden lo mismo: el título crece y la cifra y la nota
      // quedan abajo, alineadas con las de al lado.
      grid-template: 'label icon' 1fr 'value icon' auto 'hint hint' auto / minmax(0, 1fr) auto;
      column-gap: 8px;
      height: 100%;
      padding: 20px;
      border-radius: 20px;
      border: 1px solid var(--color-border);
      background-color: var(--color-surface);
      box-sizing: border-box;
      transition: transform 0.2s ease, box-shadow 0.2s ease;

      &:hover {
        transform: translateY(-2px);
        box-shadow: var(--shadow-md);
      }

      &--primary {
        background: linear-gradient(180deg, var(--color-primary) 0%, color-mix(in srgb, var(--color-primary) 70%, black) 100%);
        border-color: var(--color-primary);

        .opera-metric__label {
          color: var(--color-on-primary);
        }

        .opera-metric__value {
          color: var(--color-on-primary);
        }

        .opera-metric__hint {
          color: color-mix(in srgb, var(--color-on-primary) 78%, transparent);
        }

        .opera-metric__icon-wrapper {
          background-color: var(--color-on-primary);
          border: none;
          color: var(--color-primary);
        }
      }

      &__label {
        grid-area: label;
        margin: 0;
        font-size: 15px;
        font-weight: 500;
        letter-spacing: -0.3px;
        color: var(--color-text-strong);
        line-height: 1.25;
      }

      &__value {
        grid-area: value;
        margin: 6px 0 4px 0;
        font-size: clamp(34px, 3.5vw, 50px);
        font-weight: 600;
        letter-spacing: -1px;
        color: var(--color-text-strong);
        line-height: 1.1;
      }

      &__hint {
        grid-area: hint;
        margin: 0;
        font-size: 13.5px;
        font-weight: 400;
        letter-spacing: -0.2px;
        color: var(--color-text-muted);
        line-height: 1.3;
      }

      &__icon-wrapper {
        grid-area: icon;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 44px;
        height: 44px;
        border-radius: 50%;
        background-color: var(--color-surface-muted);
        border: 1px solid var(--color-border);
        color: var(--color-text-strong);
        flex-shrink: 0;
        transition: background-color 0.15s ease;
      }
    }

    // Cinco tarjetas en fila: se compacta para que el título no se monte sobre el icono.
    @container (max-width: 210px) {
      .opera-metric {
        padding: 14px;
      }

      .opera-metric__label {
        font-size: 13px;
      }

      .opera-metric__hint {
        font-size: 12px;
      }

      .opera-metric__icon-wrapper {
        width: 32px;
        height: 32px;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OperaMetricCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
  readonly hint = input.required<string>();
  readonly icon = input.required<IconName>();
  readonly isPrimary = input<boolean>(false);
}
