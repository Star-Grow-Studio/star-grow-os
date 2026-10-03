import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Bloque de esqueleto.
 *
 * Representa el espacio que ocupará contenido real mientras se carga. Se
 * prefiere a un spinner porque conserva la estructura de la página y evita el
 * salto de layout al llegar los datos.
 */
@Component({
  selector: 'sg-skeleton',
  template: '',
  host: {
    class: 'sg-skeleton',
    '[style.width]': 'width()',
    '[style.height]': 'height()',
    '[style.border-radius]': 'radius()',
    'aria-hidden': 'true',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SkeletonComponent {
  readonly width = input('100%');
  readonly height = input('1rem');
  readonly radius = input('var(--radius-sm)');
}
