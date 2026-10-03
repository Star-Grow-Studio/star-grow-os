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
import { parseHexColor, toHexColor } from '@shared/utils/color.util';

/** Color de reserva para el selector nativo cuando el valor no es válido aún. */
const FALLBACK_COLOR = '#000000';

/**
 * Selector de color del design system.
 *
 * Muestra tres affordances del mismo valor: muestra de color, selector nativo y
 * hexadecimal editable. La validación del formato la aporta el formulario
 * (`Validators.pattern`); el indicador visual informa si el valor es legible.
 */
@Component({
  selector: 'sg-color-field',
  imports: [IconComponent],
  templateUrl: './color-field.component.html',
  styleUrl: './color-field.component.scss',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => ColorFieldComponent),
      multi: true,
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ColorFieldComponent implements ControlValueAccessor {
  readonly label = input.required<string>();
  readonly hint = input<string | undefined>();
  readonly error = input<string | undefined>();

  protected readonly controlId = createFieldId('color');
  protected readonly hintId = `${this.controlId}-hint`;
  protected readonly errorId = `${this.controlId}-error`;

  protected readonly value = signal('');
  protected readonly disabled = signal(false);
  protected readonly isValid = computed(() => parseHexColor(this.value()) !== null);
  protected readonly pickerValue = computed(() => {
    const parsed = parseHexColor(this.value());

    return parsed ? toHexColor(parsed) : FALLBACK_COLOR;
  });
  protected readonly showError = computed(() => (this.error() ?? '').length > 0);
  protected readonly describedBy = computed(() => {
    const ids: string[] = [];

    if (this.showError()) {
      ids.push(this.errorId);
    } else if ((this.hint() ?? '').length > 0) {
      ids.push(this.hintId);
    }

    return ids.length > 0 ? ids.join(' ') : null;
  });

  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  writeValue(value: string | null): void {
    this.value.set(value ?? '');
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }

  protected handlePicker(event: Event): void {
    const target = event.target;

    if (!(target instanceof HTMLInputElement)) {
      return;
    }

    // El selector nativo siempre entrega `#rrggbb`.
    this.emit(target.value);
  }

  protected handleHex(event: Event): void {
    const target = event.target;

    if (!(target instanceof HTMLInputElement)) {
      return;
    }

    this.emit(target.value);
  }

  protected handleBlur(): void {
    const parsed = parseHexColor(this.value());

    if (parsed) {
      const normalized = toHexColor(parsed);

      this.value.set(normalized);
      this.onChange(normalized);
    }

    this.onTouched();
  }

  /** Acepta el valor tal como se escribe para no bloquear la edición. */
  private emit(raw: string): void {
    const value = raw.startsWith('#') ? raw : `#${raw}`;

    this.value.set(value);
    this.onChange(value);
  }
}
