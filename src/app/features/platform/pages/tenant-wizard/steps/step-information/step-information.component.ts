import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';

import { IconComponent } from '@shared/components/icon/icon.component';
import { SelectComponent } from '@shared/components/select/select.component';
import { TextFieldComponent } from '@shared/components/text-field/text-field.component';

import { TENANT_SECTOR_OPTIONS } from '../../../../models/tenant-summary.model';
import { TenantWizardService } from '../../../../services/tenant-wizard.service';

/**
 * Paso 1 · Información.
 *
 * Sólo lo imprescindible para crear la empresa: identidad legal, contacto y el
 * identificador con comprobación de disponibilidad en vivo.
 */
@Component({
  selector: 'sg-tenant-step-information',
  imports: [IconComponent, ReactiveFormsModule, SelectComponent, TextFieldComponent],
  templateUrl: './step-information.component.html',
  styleUrl: './step-information.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TenantStepInformationComponent {
  protected readonly wizard = inject(TenantWizardService);
  protected readonly sectors = TENANT_SECTOR_OPTIONS;

  protected readonly nameError = computed(() => {
    const control = this.wizard.informationForm.controls.name;

    return control.touched && control.invalid ? 'Indica el nombre comercial.' : undefined;
  });

  protected readonly emailError = computed(() => {
    const control = this.wizard.informationForm.controls.contactEmail;

    return control.touched && control.invalid
      ? 'Necesitamos un correo válido para el contacto.'
      : undefined;
  });
}
