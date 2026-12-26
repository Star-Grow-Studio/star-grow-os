import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, output } from '@angular/core';

import { ThemeService } from '@core/theme/services/theme.service';
import { ButtonComponent } from '@shared/components/button/button.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import type { IconName } from '@shared/components/icon/icon-registry';
import { contrastRatio, parseHexColor, readableForeground } from '@shared/utils/color.util';

import type { Appearance } from '../../models/settings.model';

/** Color principal de la plataforma: el que usa una empresa que no eligió el suyo. */
export const PLATFORM_PRIMARY = '#6155E5';

/** Colores sugeridos; todos dejan el texto legible sobre el botón. */
const PRESETS: readonly { readonly value: string; readonly label: string }[] = [
  { value: PLATFORM_PRIMARY, label: 'Índigo' },
  { value: '#2563EB', label: 'Azul' },
  { value: '#0284C7', label: 'Celeste' },
  { value: '#0F766E', label: 'Verde azulado' },
  { value: '#16A34A', label: 'Verde' },
  { value: '#EA580C', label: 'Naranja' },
  { value: '#DC2626', label: 'Rojo' },
  { value: '#DB2777', label: 'Rosa' },
  { value: '#7C3AED', label: 'Morado' },
  { value: '#334155', label: 'Grafito' },
];

const THEMES: readonly { readonly value: Appearance['themeMode']; readonly label: string; readonly hint: string; readonly icon: IconName }[] = [
  { value: 'light', label: 'Claro', hint: 'Fondo blanco', icon: 'sun' },
  { value: 'dark', label: 'Oscuro', hint: 'Fondo oscuro', icon: 'moon' },
  { value: 'system', label: 'Automático', hint: 'Según el equipo de cada persona', icon: 'device-desktop' },
];

const HEX = /^#[0-9a-f]{6}$/i;
const WHITE = { r: 255, g: 255, b: 255 };
/** Contraste mínimo de un elemento gráfico sobre fondo claro (WCAG 1.4.11). */
const MIN_CONTRAST = 3;

/** Color principal y tema por defecto de la empresa, con vista previa en vivo. */
@Component({
  selector: 'sg-appearance-settings',
  imports: [ButtonComponent, IconComponent],
  templateUrl: './appearance-settings.component.html',
  styleUrls: ['../operation-rules/operation-rules.component.scss', './appearance-settings.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppearanceSettingsComponent {
  private readonly theme = inject(ThemeService);

  readonly appearance = input.required<Appearance>();
  readonly companyName = input('');
  readonly canEdit = input(false);
  readonly save = output<Appearance>();

  protected readonly presets = PRESETS;
  protected readonly themes = THEMES;

  /** Copia editable; vuelve a lo guardado cuando el servidor responde. */
  readonly draft = linkedSignal<Appearance>(() => ({ ...this.appearance() }));
  /** Texto del campo hexadecimal (puede estar a medio escribir). */
  protected readonly hexText = linkedSignal(() => this.color());

  readonly color = computed(() => (this.draft().primaryColor ?? PLATFORM_PRIMARY).toUpperCase());
  readonly isPreset = computed(() => PRESETS.some((preset) => preset.value === this.color()));
  readonly dirty = computed(() => {
    const saved = this.appearance();
    const draft = this.draft();
    return (saved.primaryColor ?? PLATFORM_PRIMARY).toUpperCase() !== this.color() || saved.themeMode !== draft.themeMode;
  });

  /** El color se distingue poco sobre fondos claros (enlaces, bordes, iconos). */
  readonly lowContrast = computed(() => {
    const rgb = parseHexColor(this.color());
    return !!rgb && contrastRatio(rgb, WHITE) < MIN_CONTRAST;
  });
  protected readonly onPrimary = computed(() => readableForeground(this.color()) ?? '#FFFFFF');

  /** Tema que muestra la vista previa (el automático se ve como el equipo actual). */
  protected readonly previewDark = computed(() => {
    const mode = this.draft().themeMode;
    return mode === 'dark' || (mode === 'system' && this.theme.isDark());
  });

  /** La persona eligió su propio tema en su menú: no verá el de la empresa. */
  protected readonly personalTheme = computed(() =>
    this.theme.hasPreference() ? THEMES.find((t) => t.value === this.theme.themeMode())?.label ?? null : null,
  );

  setColor(value: string): void {
    const color = value.toUpperCase();
    this.draft.update((draft) => ({ ...draft, primaryColor: color === PLATFORM_PRIMARY ? null : color }));
  }

  protected onHexInput(value: string): void {
    const text = value.startsWith('#') ? value : `#${value}`;
    this.hexText.set(text);
    if (HEX.test(text)) this.setColor(text);
  }

  setTheme(themeMode: Appearance['themeMode']): void {
    this.draft.update((draft) => ({ ...draft, themeMode }));
  }

  protected useCompanyTheme(): void {
    this.theme.clearPreference();
  }

  reset(): void {
    this.draft.set({ ...this.appearance() });
  }

  submit(): void {
    if (this.canEdit() && this.dirty()) this.save.emit(this.draft());
  }
}
