import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CardComponent } from '@shared/components/card/card.component';
import { IconComponent } from '@shared/components/icon/icon.component';

import type { DashboardQuickAction } from '../../models/dashboard-kpis';

/**
 * Accesos directos del panel.
 *
 * Recibe únicamente las acciones que el usuario puede ejecutar (permisos de
 * gestión + módulos contratados): nunca se muestra un atajo que lleve a una
 * acción no permitida.
 */
@Component({
  selector: 'sg-quick-actions',
  imports: [CardComponent, IconComponent, RouterLink],
  templateUrl: './quick-actions.component.html',
  styleUrl: './quick-actions.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuickActionsComponent {
  readonly actions = input.required<readonly DashboardQuickAction[]>();
}
