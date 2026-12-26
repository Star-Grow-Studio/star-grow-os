import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Empresa que se muestra mientras carga. */
export interface SplashCompany {
  readonly name: string;
  readonly logoUrl?: string | null;
}

/**
 * Pantalla de transición global (splash screen) en runtime.
 *
 * Se muestra durante procesos de ciclo de sesión como el cierre de sesión,
 * con el logo (si tiene) y el nombre de la empresa de la sesión.
 */
@Component({
  selector: 'sg-splash-screen',
  templateUrl: './splash-screen.component.html',
  styleUrl: './splash-screen.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SplashScreenComponent {
  readonly visible = input(false);
  readonly message = input('Cargando tu espacio de trabajo…');
  readonly subtitle = input<string | null>(null);
  /** Sin empresa solo se ve el indicador de carga. */
  readonly company = input<SplashCompany | null>(null);
}
