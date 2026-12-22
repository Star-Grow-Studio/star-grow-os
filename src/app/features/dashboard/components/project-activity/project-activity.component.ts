import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CardComponent } from '@shared/components/card/card.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import { RevealDirective } from '@shared/directives/reveal.directive';

import type { DashboardProjectActivity } from '../../models/dashboard.model';

/**
 * Proyectos con más movimiento en el periodo.
 *
 * Responde a «¿dónde se está trabajando y cómo va?»: avance sobre lo que
 * vencía, fotos subidas y vencidas sin cerrar. El orden y las cifras siguen al
 * periodo del panel, no a la última edición del proyecto.
 */
@Component({
  selector: 'sg-project-activity',
  imports: [CardComponent, IconComponent, RouterLink],
  templateUrl: './project-activity.component.html',
  styleUrl: './project-activity.component.scss',
  hostDirectives: [RevealDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectActivityComponent {
  readonly projects = input.required<readonly DashboardProjectActivity[]>();
  readonly viewAllRoute = input<string | undefined>();
}
