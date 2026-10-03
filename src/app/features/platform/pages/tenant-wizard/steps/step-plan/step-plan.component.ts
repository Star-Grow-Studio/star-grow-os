import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { BadgeComponent } from '@shared/components/badge/badge.component';
import { IconComponent } from '@shared/components/icon/icon.component';

import { TenantWizardService } from '../../../../services/tenant-wizard.service';

/**
 * Paso 3 · Plan.
 *
 * El plan se elige con tarjetas comparables (nada de `select`): muestra límites,
 * módulos incluidos y recomendación de Star Grow OS.
 */
@Component({
  selector: 'sg-tenant-step-plan',
  imports: [BadgeComponent, IconComponent],
  templateUrl: './step-plan.component.html',
  styleUrl: './step-plan.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TenantStepPlanComponent {
  protected readonly wizard = inject(TenantWizardService);
}
