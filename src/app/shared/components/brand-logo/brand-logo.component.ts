import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { initialsFrom } from '@shared/utils/text.util';

/** Tamaños soportados por el logotipo. */
export type BrandLogoSize = 'sm' | 'md' | 'lg' | 'xl';
/** Tratamiento del monograma. */
export type BrandLogoTone = 'solid' | 'soft';

/** Proporción del color de marca usada como fondo en el tono `soft`. */
const SOFT_MIX_PERCENTAGE = 14;

/**
 * Marca de la plataforma o del tenant.
 *
 * Si el branding no aporta logotipo, muestra un monograma derivado del nombre
 * (la interfaz nunca queda sin identidad visual). Admite el color del tenant,
 * de modo que la vista de plataforma refleja la identidad de cada empresa.
 */
@Component({
  selector: 'sg-brand-logo',
  template: `
    @if (logoUrl(); as image) {
      <img class="brand-logo__image" [src]="image" [alt]="name()" />
    } @else {
      <span
        class="brand-logo__monogram"
        aria-hidden="true"
        [style.background-color]="monogramBackground()"
        [style.color]="monogramColor()"
      >
        {{ initials() }}
      </span>
    }

    @if (showName()) {
      <span class="brand-logo__name">{{ name() }}</span>
    }
  `,
  host: { '[class]': 'cssClass()' },
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: var(--space-3);
      min-width: 0;
    }

    .brand-logo__image,
    .brand-logo__monogram {
      flex: 0 0 auto;
      width: 2.25rem;
      height: 2.25rem;
      border-radius: var(--radius-sm);
    }

    .brand-logo__image {
      object-fit: contain;
    }

    .brand-logo__monogram {
      display: grid;
      place-items: center;
      background-color: var(--color-primary);
      color: var(--color-on-primary);
      font-size: var(--font-size-sm);
      font-weight: 700;
      letter-spacing: 0.02em;
    }

    .brand-logo__name {
      font-weight: 600;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    :host(.sg-brand-logo--sm) .brand-logo__image,
    :host(.sg-brand-logo--sm) .brand-logo__monogram {
      width: 1.75rem;
      height: 1.75rem;
      font-size: var(--font-size-xs);
    }

    :host(.sg-brand-logo--lg) .brand-logo__image,
    :host(.sg-brand-logo--lg) .brand-logo__monogram {
      width: 3rem;
      height: 3rem;
      font-size: var(--font-size-lg);
    }

    :host(.sg-brand-logo--xl) .brand-logo__image,
    :host(.sg-brand-logo--xl) .brand-logo__monogram {
      width: 3.5rem;
      height: 3.5rem;
      border-radius: var(--radius-base);
      font-size: var(--font-size-xl);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BrandLogoComponent {
  /** Nombre visible (plataforma o tenant). */
  readonly name = input.required<string>();
  /** Logotipo del tenant; si falta se muestra un monograma. */
  readonly logoUrl = input<string | undefined>();
  readonly size = input<BrandLogoSize>('md');
  readonly showName = input(true);
  /** Color de marca del tenant (hexadecimal) para el monograma. */
  readonly color = input<string | undefined>();
  readonly tone = input<BrandLogoTone>('solid');

  protected readonly initials = computed(() => initialsFrom(this.name()));
  protected readonly cssClass = computed(
    () => `sg-brand-logo sg-brand-logo--${this.size()} sg-brand-logo--${this.tone()}`,
  );
  protected readonly monogramBackground = computed(() => {
    const color = this.color();
    const fallback = 'var(--color-primary)';

    if (!color) {
      return this.tone() === 'soft'
        ? `color-mix(in srgb, ${fallback} ${SOFT_MIX_PERCENTAGE}%, transparent)`
        : fallback;
    }

    return this.tone() === 'soft'
      ? `color-mix(in srgb, ${color} ${SOFT_MIX_PERCENTAGE}%, transparent)`
      : color;
  });
  protected readonly monogramColor = computed(() =>
    this.tone() === 'soft' ? (this.color() ?? 'var(--color-primary)') : 'var(--color-on-primary)',
  );
}

