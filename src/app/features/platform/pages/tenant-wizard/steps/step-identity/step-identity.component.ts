import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';

import { ColorFieldComponent } from '@shared/components/color-field/color-field.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import { SegmentedComponent } from '@shared/components/segmented/segmented.component';
import { TextFieldComponent } from '@shared/components/text-field/text-field.component';
import { contrastRatio, parseHexColor, readableForeground } from '@shared/utils/color.util';

import { RADIUS_OPTIONS, THEME_MODE_OPTIONS } from '../../../../models/tenant-wizard.model';
import { TenantWizardService } from '../../../../services/tenant-wizard.service';

/** Umbral de contraste AA para texto normal (WCAG 2.1). */
const AA_CONTRAST_RATIO = 4.5;

/** Contraste resultante sobre el color principal. */
interface ContrastReport {
  readonly ratio: number;
  readonly passesAa: boolean;
  readonly foreground: string;
}

/**
 * Paso 2 · Identidad.
 *
 * Colores, logo, radio y modo de tema, con la vista previa del panel lateral
 * reaccionando en tiempo real. Incluye una comprobación de contraste para que
 * la marca elegida siga siendo accesible.
 */
@Component({
  selector: 'sg-tenant-step-identity',
  imports: [ColorFieldComponent, IconComponent, ReactiveFormsModule, SegmentedComponent, TextFieldComponent],
  templateUrl: './step-identity.component.html',
  styleUrl: './step-identity.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TenantStepIdentityComponent {
  protected readonly wizard = inject(TenantWizardService);
  protected readonly radiusOptions = RADIUS_OPTIONS;
  protected readonly themeOptions = THEME_MODE_OPTIONS;

  protected readonly contrast = computed<ContrastReport | null>(() => {
    const primary = this.wizard.brandColors().primary;
    const background = parseHexColor(primary);
    const foreground = readableForeground(primary);
    const parsedForeground = foreground ? parseHexColor(foreground) : null;

    if (!background || !foreground || !parsedForeground) {
      return null;
    }

    const ratio = contrastRatio(background, parsedForeground);

    return {
      ratio: Math.round(ratio * 10) / 10,
      passesAa: ratio >= AA_CONTRAST_RATIO,
      foreground,
    };
  });

  protected readonly primaryError = computed(() => this.colorError('primary'));
  protected readonly secondaryError = computed(() => this.colorError('secondary'));
  protected readonly accentError = computed(() => this.colorError('accent'));

  protected isPresetActive(presetId: string): boolean {
    return this.wizard.selectedPresetId() === presetId;
  }

  private colorError(field: 'primary' | 'secondary' | 'accent'): string | undefined {
    const control = this.wizard.identityForm.controls[field];

    return control.touched && control.invalid
      ? 'Usa un color hexadecimal, por ejemplo #6155E5.'
      : undefined;
  }
}
