import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { IconComponent } from '@shared/components/icon/icon.component';

/**
 * Cabecera del shell de aplicación.
 *
 * Contiene el disparador del drawer (móvil), el título de la página activa y dos
 * huecos que rellena cada layout:
 * - `[sgHeaderSearch]`: buscador global. Si el layout no lo proyecta, no ocupa
 *   espacio (la cabecera se adapta sola).
 * - `[sgHeaderActions]`: acciones de contexto (notificaciones, usuario…).
 *
 * El título lo aporta el layout a partir de la ruta activa, así que la cabecera
 * es idéntica en todas las páginas sin repetirse en cada feature.
 */
@Component({
  selector: 'sg-app-header',
  imports: [IconComponent],
  templateUrl: './app-header.component.html',
  styleUrl: './app-header.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppHeaderComponent {
  readonly title = input.required<string>();
  readonly subtitle = input<string | undefined>();
  readonly menuLabel = input('Abrir navegación');

  /** Se emite al pulsar el disparador del drawer. */
  readonly menuToggled = output<void>();
}
