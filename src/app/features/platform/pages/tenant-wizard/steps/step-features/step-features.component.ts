import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

import type { TenantFeatureKey } from '@core/tenant/models/tenant-features.model';
import { BadgeComponent } from '@shared/components/badge/badge.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import { SwitchComponent } from '@shared/components/switch/switch.component';

import {
  TENANT_FEATURE_CATALOG,
  featureAvailabilityLabel,
  isFeatureIncludedInPlan,
} from '../../../../models/tenant-feature-catalog.model';
import { TenantWizardService } from '../../../../services/tenant-wizard.service';

/**
 * Paso 4 · Funcionalidades.
 *
 * Cada módulo es una tarjeta con icono, descripción, estado e información del
 * plan que lo incluye. Los módulos fuera del plan quedan bloqueados (estado
 * comunicado con texto e icono, nunca sólo con color).
 */
@Component({
  selector: 'sg-tenant-step-features',
  imports: [BadgeComponent, IconComponent, ReactiveFormsModule, SwitchComponent],
  templateUrl: './step-features.component.html',
  styleUrl: './step-features.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TenantStepFeaturesComponent {
  protected readonly wizard = inject(TenantWizardService);
  protected readonly catalog = TENANT_FEATURE_CATALOG;
  protected readonly controls = this.wizard.featuresForm.controls;

  protected isAvailable(key: TenantFeatureKey): boolean {
    return isFeatureIncludedInPlan(key, this.wizard.plan());
  }

  protected availabilityLabel(key: TenantFeatureKey): string {
    return featureAvailabilityLabel(key);
  }

  protected stateCaption(key: TenantFeatureKey): string {
    return this.wizard.enabledFeatures().includes(key) ? 'Activo' : 'Inactivo';
  }

  protected controlFor(key: TenantFeatureKey): FormControl<boolean> {
    return this.controls[key];
  }
}
