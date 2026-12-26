import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { BadgeComponent } from '@shared/components/badge/badge.component';
import { CardComponent } from '@shared/components/card/card.component';
import { IconComponent } from '@shared/components/icon/icon.component';

import type { DashboardAssignment } from '../../models/dashboard.model';
import { assignmentStatusPresentation } from '../../models/dashboard.presentation';

/** Lo último que se movió: cada fila lleva a su asignación. */
@Component({
  selector: 'sg-recent-assignments',
  imports: [BadgeComponent, CardComponent, IconComponent, RouterLink],
  templateUrl: './recent-assignments.component.html',
  styleUrl: './recent-assignments.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecentAssignmentsComponent {
  readonly assignments = input.required<readonly DashboardAssignment[]>();
  readonly viewAllRoute = input<string | undefined>();
  readonly locale = input('es');

  protected readonly rows = computed(() => {
    // Es un día del calendario, sin hora: en UTC no se corre al anterior.
    const day = new Intl.DateTimeFormat(this.locale(), { day: 'numeric', month: 'short', timeZone: 'UTC' });
    const thisYear = String(new Date().getFullYear());
    return this.assignments().map((assignment) => {
      const closed = assignment.status === 'completed' || assignment.status === 'cancelled';
      const active = assignment.status === 'pending' || assignment.status === 'in_progress';
      const year = assignment.dueDate.slice(0, 4);
      const date = day.format(new Date(`${assignment.dueDate}T00:00:00Z`)) + (year === thisYear ? '' : ` ${year}`);
      return {
        assignment,
        status: assignmentStatusPresentation(assignment.status),
        due: `${!active ? 'Límite' : assignment.overdue ? 'Venció' : 'Vence'} ${date}`,
        // Una vez cerrada, la prioridad ya no pide nada.
        urgent: assignment.priority === 'Alta' && !closed,
      };
    });
  });
}
