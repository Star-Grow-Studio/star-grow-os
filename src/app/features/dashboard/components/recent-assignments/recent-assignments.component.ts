import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { BadgeComponent } from '@shared/components/badge/badge.component';
import { CardComponent } from '@shared/components/card/card.component';
import { RevealDirective } from '@shared/directives/reveal.directive';
import { formatShortDate, formatTime } from '@shared/utils/date.util';

import type { DashboardAssignment } from '../../models/dashboard.model';
import { assignmentStatusPresentation } from '../../models/dashboard.presentation';

/**
 * Últimas asignaciones del equipo.
 *
 * Tabla compacta: es la lectura correcta para cinco columnas comparables
 * (proyecto, actividad, responsable, estado y fecha). Sólo se usa el patrón de
 * tabla en pantallas donde cabe; por debajo se convierte en una lista apilada
 * con la etiqueta de cada celda, sin scroll horizontal ni columnas cortadas.
 *
 * Los estados van en etiquetas con texto y las fechas respetan el idioma y la
 * zona horaria del tenant.
 */
@Component({
  selector: 'sg-recent-assignments',
  imports: [BadgeComponent, CardComponent, RouterLink],
  templateUrl: './recent-assignments.component.html',
  styleUrl: './recent-assignments.component.scss',
  hostDirectives: [RevealDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecentAssignmentsComponent {
  readonly assignments = input.required<readonly DashboardAssignment[]>();
  readonly viewAllRoute = input<string | undefined>();
  /** Idioma del tenant: define el formato de las fechas. */
  readonly locale = input('es');
  readonly timezone = input<string | undefined>();

  protected readonly rows = computed(() => {
    const context = { locale: this.locale(), timezone: this.timezone() };

    return this.assignments().map((assignment) => ({
      assignment,
      presentation: assignmentStatusPresentation(assignment.status),
      // Fecha y hora en una sola lectura: la celda decide dónde parte la línea.
      scheduledLabel:
        `${formatShortDate(assignment.scheduledAt, context)}` +
        ` · ${formatTime(assignment.scheduledAt, context)}`,
    }));
  });
}
