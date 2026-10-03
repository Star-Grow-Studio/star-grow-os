import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { EmptyStateComponent } from '@shared/components/empty-state/empty-state.component';

/**
 * Marcador de un módulo todavía no desarrollado.
 *
 * Permite dejar el routing de todas las features cableado y compilando sin
 * escribir vistas de negocio. Se sustituye por la página real cuando el módulo
 * se implemente: en ese momento sólo cambia el `routes.ts` de la feature.
 */
@Component({
  selector: 'sg-page-placeholder',
  imports: [EmptyStateComponent],
  template: `
    <section class="page-placeholder">
      <sg-empty-state [title]="title()" [description]="description()">
        <ng-content />
      </sg-empty-state>
    </section>
  `,
  styles: `
    .page-placeholder {
      display: block;
      width: 100%;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PagePlaceholderComponent {
  /** Provisto desde el `data` de la ruta (bindings de componente del router). */
  readonly title = input.required<string>();
  readonly description = input<string>();
}
