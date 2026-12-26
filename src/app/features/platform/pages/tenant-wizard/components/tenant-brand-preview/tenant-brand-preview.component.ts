import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
} from '@angular/core';

import type { ThemeMode } from '@core/theme/models/theme.model';
import type { BrandColors } from '@core/tenant/models/tenant-branding.model';
import { IconComponent } from '@shared/components/icon/icon.component';
import { readableForeground } from '@shared/utils/color.util';

const INITIALS_LIMIT = 2;

/** Fondo del marco del navegador simulado. */
const LIGHT_SURFACE = '#FFFFFF';

/**
 * Vista previa en vivo de la identidad de una empresa.
 *
 * No crea estilos paralelos: escribe los tokens de marca como CSS variables en
 * su propio host y deja que el resto de la interfaz (sidebar, cards, badges)
 * los consuma como en la aplicación real, así que lo que se ve es exactamente
 * el sistema de tokens de Star Grow OS.
 */
@Component({
  selector: 'sg-tenant-brand-preview',
  imports: [IconComponent],
  templateUrl: './tenant-brand-preview.component.html',
  styleUrl: './tenant-brand-preview.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TenantBrandPreviewComponent {
  readonly name = input.required<string>();
  readonly logoUrl = input<string | undefined>();
  readonly accessUrl = input<string | undefined>();
  readonly colors = input.required<BrandColors>();
  readonly borderRadius = input<string | undefined>();
  readonly themeMode = input<ThemeMode>('system');

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly initials = computed(() => toInitials(this.name()));
  protected readonly metrics = [
    { label: 'Proyectos', value: '128' },
    { label: 'Equipos', value: '12' },
  ];

  constructor() {
    effect(() => this.applyBrandTokens());
  }

  /** Traduce el branding del borrador a variables CSS del host. */
  private applyBrandTokens(): void {
    const colors = this.colors();
    const element = this.host.nativeElement;
    const style = element.style;

    style.setProperty('--color-primary', colors.primary);
    style.setProperty('--color-on-primary', readableForeground(colors.primary) ?? LIGHT_SURFACE);
    style.setProperty('--color-secondary', colors.secondary);
    style.setProperty('--color-accent', colors.accent);
    style.setProperty('--color-success', colors.success);
    style.setProperty('--color-warning', colors.warning);
    style.setProperty('--color-danger', colors.danger);

    const radius = this.borderRadius();

    if (radius) {
      style.setProperty('--radius-base', radius);
    }

    element.setAttribute('data-theme', this.resolveMode());
    style.setProperty('--preview-surface', LIGHT_SURFACE);
  }

  private resolveMode(): 'light' | 'dark' {
    const mode = this.themeMode();

    if (mode !== 'system') {
      return mode;
    }

    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return 'light';
    }

    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
}

function toInitials(name: string): string {
  const words = name
    .split(/\s+/)
    .filter((word) => word.length > 0)
    .slice(0, INITIALS_LIMIT);

  if (words.length === 0) {
    return 'SG';
  }

  return words.map((word) => word.charAt(0).toUpperCase()).join('');
}
