import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Pantalla de transición global (splash screen) en runtime.
 *
 * Se muestra durante procesos de ciclo de sesión como el cierre de sesión,
 * manteniendo la identidad visual de Star Grow OS (o del tenant activo).
 */
@Component({
  selector: 'sg-splash-screen',
  templateUrl: './splash-screen.component.html',
  styleUrl: './splash-screen.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SplashScreenComponent {
  readonly visible = input(false);
  readonly brandName = input('Star Grow OS');
  readonly message = input('Cargando tu espacio de trabajo…');
  readonly subtitle = input<string | null>(null);
}
