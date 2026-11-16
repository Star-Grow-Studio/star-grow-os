import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

import { IconComponent } from '@shared/components/icon/icon.component';
import type { IconName } from '@shared/components/icon/icon-registry';

/**
 * Cabecera del shell de aplicación.
 *
 * Contiene el disparador del drawer (móvil), el contexto/título de la página
 * activa (con enlace padre opcional en vistas anidadas) y dos huecos que
 * rellena cada layout:
 * - `[sgHeaderSearch]`: buscador global.
 * - `[sgHeaderActions]`: acciones de contexto (notificaciones, usuario…).
 */
@Component({
  selector: 'sg-app-header',
  imports: [IconComponent, RouterLink],
  templateUrl: './app-header.component.html',
  styleUrl: './app-header.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppHeaderComponent {
  readonly title = input.required<string>();
  readonly subtitle = input<string | undefined>();
  readonly parentLabel = input<string | undefined>();
  readonly parentRoute = input<string | undefined>();
  readonly icon = input<IconName | undefined>();
  readonly menuLabel = input('Abrir navegación');

  /** Se emite al pulsar el disparador del drawer. */
  readonly menuToggled = output<void>();
}
