import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { IconComponent } from '@shared/components/icon/icon.component';
import type { DashboardQuickAction } from '../../models/dashboard-kpis';

/**
 * Quick access panel displayed on the dashboard according to the Figma design.
 * Displays direct actions in a responsive 2-column grid.
 */
@Component({
  selector: 'sg-quick-actions',
  imports: [IconComponent, RouterLink],
  templateUrl: './quick-actions.component.html',
  styleUrl: './quick-actions.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuickActionsComponent {
  readonly actions = input.required<readonly DashboardQuickAction[]>();
}
