import {
  ChangeDetectionStrategy,
  Component,
  computed,
  forwardRef,
  input,
  signal,
} from '@angular/core';
import { NG_VALUE_ACCESSOR, type ControlValueAccessor } from '@angular/forms';

import { IconComponent } from '@shared/components/icon/icon.component';
import { createFieldId } from '@shared/utils/id.util';

const DEFAULT_STEP = 1;

/**
 * Control numérico con deslizador.
 *
 * Combina un `<input type="range">` (ajuste rápido) con un `<input type="number">`
 * (valor exacto). Ambos escriben el mismo valor del formulario; el teclado y el
 * teclado numérico funcionan, así que se puede usar en móvil y con lectores.
 */
@Component({
  selector: 'sg-range',
  imports: [IconComponent],
  templateUrl: './range.component.html',
  styleUrl: './range.component.scss',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => RangeComponent),
      multi: true,
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RangeComponent implements ControlValueAccessor {
  readonly label = input.required<string>();
  readonly min = input(0);
  readonly max = input(100);
  readonly step = input(DEFAULT_STEP);
  /** Unidad mostrada junto al valor (por ejemplo `usuarios`). */
  readonly unit = input<string | undefined>();
  readonly hint = input<string | undefined>();
  readonly error = input<string | undefined>();
  /** Límite superior del plan: informativo, no bloquea la edición. */
  readonly planLimit = input<number | undefined>();

  protected readonly controlId = createFieldId('range');
  protected readonly hintId = `${this.controlId}-hint`;
  protected readonly errorId = `${this.controlId}-error`;

  protected readonly value = signal(0);
  protected readonly disabled = signal(false);
  protected readonly showError = computed(() => (this.error() ?? '').length > 0);
  protected readonly sliderLabel = computed(() => `${this.label()} · deslizador`);
  /** Progreso 0-100 %, usado por el relleno de la pista en WebKit. */
  protected readonly sliderStyle = computed<Record<string, string>>(() => {
    const span = this.max() - this.min();
    const ratio = span > 0 ? (this.value() - this.min()) / span : 0;
    const percent = Math.min(Math.max(ratio * 100, 0), 100);

    return { '--range-progress': `${percent}%` };
  });
  protected readonly describedBy = computed(() => {
    const ids: string[] = [];

    if (this.showError()) {
      ids.push(this.errorId);
    } else if ((this.hint() ?? '').length > 0) {
      ids.push(this.hintId);
    }

    return ids.length > 0 ? ids.join(' ') : null;
  });

  private onChange: (value: number) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  writeValue(value: number | null): void {
    this.value.set(value ?? this.min());
  }

  registerOnChange(fn: (value: number) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }

  protected handleSlider(event: Event): void {
    this.emit(this.readValue(event));
  }

  protected handleNumber(event: Event): void {
    const raw = this.readValue(event);

    if (Number.isNaN(raw)) {
      return;
    }

    // Mientras se escribe no se ajusta el valor: se normaliza al perder foco.
    this.value.set(raw);
    this.onChange(raw);
  }

  protected handleBlur(): void {
    const normalized = this.normalize(this.value());

    this.value.set(normalized);
    this.onChange(normalized);
    this.onTouched();
  }

  /** Ajusta el valor al rango y al paso configurados. */
  private normalize(raw: number): number {
    const bounded = Math.min(Math.max(raw, this.min()), this.max());
    const step = this.step();
    const steps = Math.round((bounded - this.min()) / step);

    return Number((this.min() + steps * step).toFixed(2));
  }

  private emit(raw: number): void {
    if (Number.isNaN(raw)) {
      return;
    }

    const normalized = this.normalize(raw);

    this.value.set(normalized);
    this.onChange(normalized);
  }

  private readValue(event: Event): number {
    const target = event.target;

    if (!(target instanceof HTMLInputElement)) {
      return Number.NaN;
    }

    return Number.parseInt(target.value, 10);
  }
}
