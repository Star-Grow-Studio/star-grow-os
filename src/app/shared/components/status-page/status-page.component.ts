import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * Página de estado (acceso denegado, tenant no disponible, 404…).
 *
 * Recibe su contenido desde el `data` de la ruta, de modo que un único
 * componente cubre todas las situaciones informativas sin duplicar vistas.
 */
@Component({
  selector: 'sg-status-page',
  imports: [RouterLink],
  template: `
    <section class="status-page">
      @if (code()) {
        <p class="status-page__code">{{ code() }}</p>
      }

      <h1 class="status-page__title">{{ title() }}</h1>

      @if (description()) {
        <p class="status-page__description">{{ description() }}</p>
      }

      @if (actionRoute(); as route) {
        <a class="status-page__action" [routerLink]="route">{{ actionLabel() }}</a>
      }
    </section>
  `,
  styles: `
    .status-page {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--space-3);
      margin: var(--space-16) auto;
      max-width: 32rem;
      padding: var(--space-6);
      text-align: center;
    }

    .status-page__code {
      font-size: var(--font-size-sm);
      font-weight: 600;
      letter-spacing: 0.08em;
      color: var(--color-primary);
      text-transform: uppercase;
    }

    .status-page__description {
      color: var(--color-text-muted);
    }

    .status-page__action {
      margin-top: var(--space-2);
      padding: var(--space-2) var(--space-4);
      border-radius: var(--radius-base);
      background-color: var(--color-primary);
      color: var(--color-on-primary);
      font-weight: 500;

      &:hover {
        text-decoration: none;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusPageComponent {
  readonly code = input<string>();
  readonly title = input.required<string>();
  readonly description = input<string>();
  readonly actionLabel = input<string>();
  readonly actionRoute = input<string>();
}
