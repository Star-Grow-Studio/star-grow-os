import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { IconComponent } from '@shared/components/icon/icon.component';
import type { IconName } from '@shared/components/icon/icon-registry';

/** Variantes visuales de una etiqueta de estado. */
export type BadgeVariant = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info';

/**
 * Etiqueta compacta para estados y contadores.
 *
 * Agnóstica del negocio: comunica una variante semántica y, opcionalmente, un
 * icono asociado. El estado nunca depende sólo del color: siempre hay texto.
 */
@Component({
  selector: 'sg-badge',
  imports: [IconComponent],
  template: `
    @if (icon(); as iconName) {
      <sg-icon [name]="iconName" [size]="13" />
    }

    <ng-content />
  `,
  host: { '[class]': 'cssClass()' },
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
      min-height: 1.5rem;
      padding-inline: var(--space-2);
      border-radius: var(--radius-full);
      font-size: var(--font-size-xs);
      font-weight: 600;
      white-space: nowrap;
      background-color: var(--color-surface-muted);
      color: var(--color-text-muted);
    }

    :host(.sg-badge--primary) {
      background-color: var(--color-primary-soft);
      color: var(--color-primary);
    }

    :host(.sg-badge--success) {
      background-color: var(--color-success-soft);
      color: var(--color-success);
    }

    :host(.sg-badge--warning) {
      background-color: var(--color-warning-soft);
      color: var(--color-warning);
    }

    :host(.sg-badge--danger) {
      background-color: var(--color-danger-soft);
      color: var(--color-danger);
    }

    :host(.sg-badge--info) {
      background-color: var(--color-info-soft);
      color: var(--color-info);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BadgeComponent {
  readonly variant = input<BadgeVariant>('neutral');
  readonly icon = input<IconName | undefined>();

  protected readonly cssClass = computed(() => `sg-badge sg-badge--${this.variant()}`);
}
