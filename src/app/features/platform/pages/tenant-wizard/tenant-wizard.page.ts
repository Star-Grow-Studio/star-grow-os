import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

import { BadgeComponent } from '@shared/components/badge/badge.component';
import { ButtonComponent } from '@shared/components/button/button.component';
import { CardComponent } from '@shared/components/card/card.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import { StepperComponent } from '@shared/components/stepper/stepper.component';

import { TENANT_FEATURE_CATALOG } from '../../models/tenant-feature-catalog.model';
import { planById } from '../../models/tenant-plan.model';
import { tenantUrl } from '../../models/tenant-wizard.model';
import { TenantWizardService } from '../../services/tenant-wizard.service';
import { TenantBrandPreviewComponent } from './components/tenant-brand-preview/tenant-brand-preview.component';
import {
  TenantStepConfigurationComponent,
  TenantStepDomainComponent,
  TenantStepFeaturesComponent,
  TenantStepIdentityComponent,
  TenantStepInformationComponent,
  TenantStepPlanComponent,
  TenantStepReviewComponent,
} from './steps';

/**
 * Onboarding de alta y edición de empresas.
 *
 * Una sola página sirve a los dos flujos: si la ruta trae `slug`, carga la
 * empresa y el asistente trabaja en modo edición. La vista previa de marca
 * acompaña todo el recorrido para que el resultado sea predecible.
 */
@Component({
  selector: 'sg-tenant-wizard-page',
  imports: [
    BadgeComponent,
    ButtonComponent,
    CardComponent,
    IconComponent,
    StepperComponent,
    TenantBrandPreviewComponent,
    TenantStepConfigurationComponent,
    TenantStepDomainComponent,
    TenantStepFeaturesComponent,
    TenantStepIdentityComponent,
    TenantStepInformationComponent,
    TenantStepPlanComponent,
    TenantStepReviewComponent,
  ],
  providers: [TenantWizardService],
  templateUrl: './tenant-wizard.page.html',
  styleUrl: './tenant-wizard.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TenantWizardPage {
  private readonly route = inject(ActivatedRoute);

  protected readonly wizard = inject(TenantWizardService);
  protected readonly stepsOpen = signal(false);

  protected readonly heading = computed(() =>
    this.wizard.isEditMode()
      ? `Configurar ${this.wizard.displayName()}`
      : 'Nueva empresa',
  );
  protected readonly resultPlan = computed(() => {
    const tenant = this.wizard.result();

    return tenant ? planById(tenant.plan) : null;
  });
  protected readonly resultFeatureLabels = computed<readonly string[]>(() => {
    const tenant = this.wizard.result();

    if (!tenant) {
      return [];
    }

    return TENANT_FEATURE_CATALOG.filter((definition) => tenant.features[definition.key]).map(
      (definition) => definition.label,
    );
  });

  constructor() {
    const slug = this.route.snapshot.paramMap.get('slug');

    if (slug) {
      void this.wizard.load(slug);
    } else {
      this.wizard.startAnother();
    }
  }

  protected toggleSteps(): void {
    this.stepsOpen.update((open) => !open);
  }

  protected onStepSelected(index: number): void {
    this.wizard.goTo(index);
    this.stepsOpen.set(false);
  }

  protected submit(): void {
    void this.wizard.submit();
  }

  protected resultUrl(): string {
    const tenant = this.wizard.result();

    return tenant ? tenantUrl(tenant.domain.subdomain) : '';
  }
}
