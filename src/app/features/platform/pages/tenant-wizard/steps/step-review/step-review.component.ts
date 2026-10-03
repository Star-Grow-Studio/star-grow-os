import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { BadgeComponent } from '@shared/components/badge/badge.component';
import { BrandLogoComponent } from '@shared/components/brand-logo/brand-logo.component';
import { CardComponent } from '@shared/components/card/card.component';
import { IconComponent } from '@shared/components/icon/icon.component';

import { TENANT_FEATURE_CATALOG } from '../../../../models/tenant-feature-catalog.model';
import { planById } from '../../../../models/tenant-plan.model';
import {
  TENANT_WIZARD_STEPS,
  type TenantWizardStepId,
} from '../../../../models/tenant-wizard.model';
import { TenantWizardService } from '../../../../services/tenant-wizard.service';

const PLAN_LABEL = 'Plan';
const STORAGE_LABEL = 'Almacenamiento';
const USERS_LABEL = 'Usuarios';
const PROJECTS_LABEL = 'Proyectos';

/** Fila del resumen final. */
interface ReviewRow {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly step: TenantWizardStepId;
}

/**
 * Paso 7 · Revisar.
 *
 * Cierra el onboarding con un resumen legible: cada bloque se puede corregir
 * saltando directamente a su paso, y el botón de creación queda en el pie.
 */
@Component({
  selector: 'sg-tenant-step-review',
  imports: [BadgeComponent, BrandLogoComponent, CardComponent, IconComponent],
  templateUrl: './step-review.component.html',
  styleUrl: './step-review.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TenantStepReviewComponent {
  protected readonly wizard = inject(TenantWizardService);

  protected readonly plan = computed(() => planById(this.wizard.draft().plan));
  protected readonly featureLabels = computed<readonly string[]>(() =>
    TENANT_FEATURE_CATALOG.filter(
      (definition) => this.wizard.draft().features[definition.key],
    ).map((definition) => definition.label),
  );
  protected readonly rows = computed<readonly ReviewRow[]>(() => {
    const draft = this.wizard.draft();

    return [
      {
        id: 'identity',
        label: 'Empresa',
        value: draft.legalName.length > 0 ? draft.legalName : draft.name,
        step: 'information',
      },
      { id: 'slug', label: 'Identificador', value: draft.slug, step: 'information' },
      { id: 'plan', label: PLAN_LABEL, value: planById(draft.plan).name, step: 'plan' },
      {
        id: 'users',
        label: USERS_LABEL,
        value: `${draft.limits.users} usuarios`,
        step: 'configuration',
      },
      {
        id: 'projects',
        label: PROJECTS_LABEL,
        value: `${draft.limits.projects} proyectos`,
        step: 'configuration',
      },
      {
        id: 'storage',
        label: STORAGE_LABEL,
        value: `${draft.limits.storageGb} GB`,
        step: 'configuration',
      },
      {
        id: 'region',
        label: 'Formato regional',
        value: `${draft.settings.locale} · ${draft.settings.timezone} · ${draft.settings.currency}`,
        step: 'configuration',
      },
      {
        id: 'domain',
        label: 'Dirección',
        value: this.wizard.accessUrl(),
        step: 'domain',
      },
    ];
  });

  protected edit(stepId: TenantWizardStepId): void {
    const index = TENANT_WIZARD_STEPS.findIndex((step) => step.id === stepId);

    if (index >= 0) {
      this.wizard.goTo(index);
    }
  }
}
