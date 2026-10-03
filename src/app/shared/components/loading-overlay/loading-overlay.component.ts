import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Indicador global de carga.
 *
 * Se alimenta de `LoadingService` (vía el layout raíz) y se superpone a la
 * interfaz sin bloquearla por completo: es informativo, no un modal.
 */
@Component({
  selector: 'sg-loading-overlay',
  templateUrl: './loading-overlay.component.html',
  styleUrl: './loading-overlay.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoadingOverlayComponent {
  readonly visible = input(false);
  readonly label = input('Cargando información…');
}
