import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { IconComponent } from '@shared/components/icon/icon.component';
import type { IconName } from '@shared/components/icon/icon-registry';

/** Jerarquía visual de una acción. */
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
/** Densidad del botón. */
export type ButtonSize = 'sm' | 'md' | 'lg';

const SPINNER_SIZE = 16;

/**
 * Botón del design system.
 *
 * Una sola acción principal por vista (`primary`); el resto secundarias o
 * fantasma. Admite estado de carga y navegación por router cuando recibe
 * `routerLink` (renderiza un `<a>` manteniendo el mismo aspecto y accesibilidad).
 */
@Component({
  selector: 'sg-button',
  imports: [IconComponent, NgTemplateOutlet, RouterLink],
  templateUrl: './button.component.html',
  styleUrl: './button.component.scss',
  host: { '[class]': 'hostClass()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ButtonComponent {
  readonly variant = input<ButtonVariant>('primary');
  readonly size = input<ButtonSize>('md');
  readonly type = input<'button' | 'submit'>('button');
  readonly iconStart = input<IconName | undefined>();
  readonly iconEnd = input<IconName | undefined>();
  readonly loading = input(false);
  readonly disabled = input(false);
  readonly fullWidth = input(false);
  readonly routerLink = input<string | undefined>();
  readonly ariaLabel = input<string | undefined>();

  protected readonly spinnerSize = SPINNER_SIZE;
  protected readonly isDisabled = computed(() => this.disabled() || this.loading());

  protected readonly hostClass = computed(
    () =>
      `sg-button sg-button--${this.variant()} sg-button--${this.size()}${
        this.fullWidth() ? ' sg-button--full' : ''
      }`,
  );
}
