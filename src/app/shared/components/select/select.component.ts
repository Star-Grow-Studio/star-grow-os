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

/** Opción de un campo de selección. */
export interface SelectOption {
  readonly value: string;
  readonly label: string;
}

/**
 * Campo de selección del design system.
 *
 * Usa un `<select>` nativo (accesible y de teclado estándar) con el estilo
 * unificado de `.sg-select`; el indicador se dibuja con el sistema de iconos.
 */
@Component({
  selector: 'sg-select',
  imports: [IconComponent],
  templateUrl: './select.component.html',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => SelectComponent),
      multi: true,
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SelectComponent implements ControlValueAccessor {
  readonly label = input.required<string>();
  readonly options = input.required<readonly SelectOption[]>();
  readonly hint = input<string | undefined>();
  readonly error = input<string | undefined>();
  readonly placeholder = input<string | undefined>();
  readonly required = input(false);

  protected readonly controlId = createFieldId('select');
  protected readonly hintId = `${this.controlId}-hint`;
  protected readonly errorId = `${this.controlId}-error`;

  protected readonly value = signal('');
  protected readonly disabled = signal(false);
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

  protected handleChange(event: Event): void {
    const target = event.target;

    if (!(target instanceof HTMLSelectElement)) {
      return;
    }

    this.value.set(target.value);
    this.onChange(target.value);
  }

  protected handleBlur(): void {
    this.onTouched();
  }
}
