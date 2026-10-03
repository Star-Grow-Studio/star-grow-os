import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { IconComponent } from '@shared/components/icon/icon.component';

/** Paso del asistente. */
export interface StepperStep {
  readonly id: string;
  readonly label: string;
  readonly description?: string;
}

/**
 * Progreso de un asistente por pasos.
 *
 * Misma estructura en todas las resoluciones: rail horizontal en pantallas
 * grandes y lista vertical (con conectores) en móvil, resuelto por CSS.
 */
@Component({
  selector: 'sg-stepper',
  imports: [IconComponent],
  templateUrl: './stepper.component.html',
  styleUrl: './stepper.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StepperComponent {
  readonly steps = input.required<readonly StepperStep[]>();
  readonly currentIndex = input(0);
  /** Permite saltar a pasos anteriores ya completados. */
  readonly interactive = input(false);
  readonly ariaLabel = input('Pasos del asistente');

  readonly stepSelected = output<number>();
}
