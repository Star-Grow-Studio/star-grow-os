import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { BadgeComponent } from '@shared/components/badge/badge.component';
import { CardComponent } from '@shared/components/card/card.component';
import { RevealDirective } from '@shared/directives/reveal.directive';

import type { DashboardProject } from '../../models/dashboard.model';
import { projectStatusPresentation } from '../../models/dashboard.presentation';

/**
 * Proyectos recientes.
 *
 * Lista compacta con nombre y estado: responde a «¿en qué se ha movido el
 * portafolio últimamente?». El estado va en una etiqueta con texto —nunca sólo
 * con color— y el nombre se trunca para que la lista no baile.
 */
@Component({
  selector: 'sg-recent-projects',
  imports: [BadgeComponent, CardComponent, RouterLink],
  templateUrl: './recent-projects.component.html',
  styleUrl: './recent-projects.component.scss',
  hostDirectives: [RevealDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecentProjectsComponent {
  readonly projects = input.required<readonly DashboardProject[]>();
  readonly viewAllRoute = input<string | undefined>();

  protected readonly rows = computed(() =>
    this.projects().map((project) => ({
      project,
      presentation: projectStatusPresentation(project.status),
    })),
  );
}
