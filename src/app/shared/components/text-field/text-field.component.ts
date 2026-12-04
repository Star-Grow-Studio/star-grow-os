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
import type { IconName } from '@shared/components/icon/icon-registry';
import { createFieldId } from '@shared/utils/id.util';

/** Tipos de entrada admitidos por el campo de texto. */
export type TextFieldType = 'text' | 'email' | 'url' | 'tel' | 'password' | 'number';

/**
 * Campo de texto del design system.
 *
 * Implementa `ControlValueAccessor`, así que se usa con Reactive Forms como
 * cualquier control nativo. Etiqueta, ayuda, error y atributos ARIA se generan
 * aquí: el consumidor sólo aporta datos y mensajes.
 */
@Component({
  selector: 'sg-text-field',
  imports: [IconComponent],
  templateUrl: './text-field.component.html',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => TextFieldComponent),
      multi: true,
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TextFieldComponent implements ControlValueAccessor {
  readonly label = input.required<string>();
  readonly placeholder = input<string | undefined>();
  readonly hint = input<string | undefined>();
  readonly error = input<string | undefined>();
  readonly type = input<TextFieldType>('text');
  readonly autocomplete = input<string | undefined>();
  readonly icon = input<IconName | undefined>();
  /** Texto fijo al final del control (por ejemplo `.stargrowos.com`). */
  readonly suffix = input<string | undefined>();
  readonly required = input(false);
  readonly readonly = input(false);
  readonly min = input<number | undefined>();
  readonly max = input<number | undefined>();
  readonly maxLength = input<number | undefined>();

  protected readonly controlId = createFieldId('text');
  protected readonly hintId = `${this.controlId}-hint`;
  protected readonly errorId = `${this.controlId}-error`;

  protected readonly value = signal('');
  protected readonly disabled = signal(false);
  protected readonly showError = computed(() => (this.error() ?? '').length > 0);
  protected readonly hasIcon = computed(() => this.icon() !== undefined);
  protected readonly hasSuffix = computed(() => (this.suffix() ?? '').length > 0);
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

  protected handleInput(event: Event): void {
    if (this.readonly() || this.disabled()) {
      return;
    }

    const target = event.target;

    if (!(target instanceof HTMLInputElement)) {
      return;
    }

    this.value.set(target.value);
    this.onChange(target.value);
  }

  protected handleBlur(): void {
    this.onTouched();
  }
}
