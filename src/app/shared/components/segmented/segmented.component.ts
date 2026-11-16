import {
  ChangeDetectionStrategy,
  Component,
  forwardRef,
  input,
  output,
  signal,
} from '@angular/core';
import { NG_VALUE_ACCESSOR, type ControlValueAccessor } from '@angular/forms';

import { IconComponent } from '@shared/components/icon/icon.component';
import type { IconName } from '@shared/components/icon/icon-registry';

/** Opción de un grupo segmentado. */
export interface SegmentedOption {
  readonly value: string;
  readonly label: string;
  readonly icon?: IconName;
  /**
   * Muestra sólo el icono. El literal se mantiene para lectores de pantalla:
   * el grupo nunca queda sin nombre accesible.
   */
  readonly hideLabel?: boolean;
}

/**
 * Grupo de opciones exclusivas (filtros, presets, densidad).
 *
 * Es un `ControlValueAccessor`, así que funciona con Reactive Forms
 * (`[formControl]`) y también de forma autónoma con `(valueChange)`. Con
 * `hideLabel` el grupo muestra sólo iconos (ajustes compactos como el tema),
 * manteniendo el literal para lectores de pantalla.
 *
 * Se implementa con botones y `aria-pressed` en lugar de radios ocultos para
 * mantener áreas táctiles grandes, foco visible y teclado nativo.
 */
@Component({
  selector: 'sg-segmented',
  imports: [IconComponent],
  template: `
    <div class="segmented" role="group" [attr.aria-label]="ariaLabel()">
      @for (option of options(); track option.value) {
        <button
          type="button"
          class="segmented__item"
          [class.segmented__item--active]="option.value === currentValue()"
          [attr.aria-pressed]="option.value === currentValue()"
          (click)="select(option.value)"
        >
          @if (option.icon; as iconName) {
            <sg-icon [name]="iconName" [size]="16" />
          }

          @if (option.hideLabel) {
            <span class="sg-sr-only">{{ option.label }}</span>
          } @else {
            <span>{{ option.label }}</span>
          }
        </button>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      max-width: 100%;
    }

    .segmented {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-1);
      width: fit-content;
      max-width: 100%;
      padding: var(--space-1);
      border-radius: var(--radius-lg);
      background-color: var(--color-surface-muted);
    }

    .segmented__item {
      display: inline-flex;
      flex: 1 1 auto;
      gap: var(--space-2);
      align-items: center;
      justify-content: center;
      min-height: 2.75rem;
      padding-inline: var(--space-3);
      border: 0;
      border-radius: var(--radius-full);
      background-color: transparent;
      color: var(--color-text-muted);
      font-size: var(--font-size-sm);
      font-weight: 600;
      white-space: nowrap;
      cursor: pointer;
      transition:
        background-color var(--transition-fast),
        color var(--transition-fast),
        box-shadow var(--transition-fast);

      &:hover {
        color: var(--color-text-strong);
      }

      &:focus-visible {
        outline: 2px solid var(--color-focus);
        outline-offset: 2px;
      }

      &:disabled {
        cursor: not-allowed;
        opacity: 0.55;
      }
    }

    .segmented__item--active {
      background-color: var(--color-surface);
      color: var(--color-text-strong);
      box-shadow: var(--shadow-xs);
    }
  `,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => SegmentedComponent),
      multi: true,
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SegmentedComponent implements ControlValueAccessor {
  readonly options = input.required<readonly SegmentedOption[]>();
  readonly ariaLabel = input<string | undefined>();

  readonly valueChange = output<string>();

  protected readonly currentValue = signal<string | undefined>(undefined);

  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  writeValue(value: string | null): void {
    this.currentValue.set(value ?? undefined);
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  protected select(value: string): void {
    if (value === this.currentValue()) {
      return;
    }

    this.currentValue.set(value);
    this.onChange(value);
    this.onTouched();
    this.valueChange.emit(value);
  }
}
