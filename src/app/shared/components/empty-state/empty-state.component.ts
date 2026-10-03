import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Estado vacío genérico (listas sin datos, módulos pendientes, errores leves).
 * Proyecta contenido libre para acciones contextuales.
 */
@Component({
  selector: 'sg-empty-state',
  template: `
    <div class="empty-state">
      <h3 class="empty-state__title">{{ title() }}</h3>

      @if (description()) {
        <p class="empty-state__description">{{ description() }}</p>
      }

      <div class="empty-state__content">
        <ng-content />
      </div>
    </div>
  `,
  styles: `
    .empty-state {
      display: flex;
      flex-direction: column;
      gap: var(--space-3);
      align-items: flex-start;
      padding: var(--space-6);
      border: 1px dashed var(--color-border-strong);
      border-radius: var(--radius-lg);
      background-color: var(--color-surface);
    }

    .empty-state__title {
      font-size: var(--font-size-lg);
      font-weight: 600;
    }

    .empty-state__description {
      max-width: 60ch;
      color: var(--color-text-muted);
    }

    .empty-state__content:empty {
      display: none;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmptyStateComponent {
  readonly title = input.required<string>();
  readonly description = input<string>();
}
