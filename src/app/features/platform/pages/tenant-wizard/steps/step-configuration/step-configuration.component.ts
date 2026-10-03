import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';

import { CardComponent } from '@shared/components/card/card.component';
import { RangeComponent } from '@shared/components/range/range.component';
import { SelectComponent } from '@shared/components/select/select.component';

import {
  CURRENCY_OPTIONS,
  DATE_FORMAT_OPTIONS,
  LOCALE_OPTIONS,
  TIMEZONE_OPTIONS,
} from '../../../../models/tenant-wizard.model';
import { TenantWizardService } from '../../../../services/tenant-wizard.service';

const STORAGE_STEP_GB = 10;
const PROJECT_STEP = 10;
const USER_STEP = 5;

/**
 * Paso 5 · Configuración.
 *
 * Los límites se sienten como configuración avanzada (deslizador + valor exacto,
 * con el techo del plan siempre visible) y no como una lista interminable de
 * campos.
 */
@Component({
  selector: 'sg-tenant-step-configuration',
  imports: [CardComponent, RangeComponent, ReactiveFormsModule, SelectComponent],
  templateUrl: './step-configuration.component.html',
  styleUrl: './step-configuration.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TenantStepConfigurationComponent {
  protected readonly wizard = inject(TenantWizardService);
  protected readonly userStep = USER_STEP;
  protected readonly projectStep = PROJECT_STEP;
  protected readonly storageStep = STORAGE_STEP_GB;

  protected readonly localeOptions = LOCALE_OPTIONS;
  protected readonly timezoneOptions = TIMEZONE_OPTIONS;
  protected readonly currencyOptions = CURRENCY_OPTIONS;
  protected readonly dateFormatOptions = DATE_FORMAT_OPTIONS;

  protected readonly planLimits = computed(() => this.wizard.planDetails().limits);
  protected readonly planName = computed(() => this.wizard.planDetails().name);

  protected readonly limitError = computed(() =>
    this.wizard.configurationStepValid()
      ? undefined
      : `Ajusta los límites al rango del plan ${this.planName()}.`,
  );
}
