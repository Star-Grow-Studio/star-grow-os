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

export type InputFieldType = 'text' | 'email' | 'password' | 'tel' | 'number';

/**
 * Reusable, frameless input field component matching the Figma design system.
 * Transparent background, custom icon slot, and optional password visibility toggle.
 */
@Component({
  selector: 'sg-input-field',
  imports: [IconComponent],
  templateUrl: './input-field.component.html',
  styleUrl: './input-field.component.scss',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => InputFieldComponent),
      multi: true,
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InputFieldComponent implements ControlValueAccessor {
  readonly label = input.required<string>();
  readonly placeholder = input<string | undefined>();
  readonly error = input<string | undefined>();
  readonly type = input<InputFieldType>('text');
  readonly autocomplete = input<string | undefined>();
  readonly icon = input<IconName | undefined>();
  readonly disabledInput = input<boolean | undefined>(undefined, { alias: 'disabled' });

  protected readonly controlId = createFieldId('input');
  protected readonly value = signal('');
  protected readonly disabled = signal(false);
  protected readonly passwordVisible = signal(false);

  protected readonly isDisabled = computed(() => this.disabledInput() ?? this.disabled());
  protected readonly isPasswordType = computed(() => this.type() === 'password');
  protected readonly hasIcon = computed(() => this.icon() !== undefined);
  protected readonly showError = computed(() => (this.error() ?? '').length > 0);

  protected readonly effectiveType = computed(() => {
    if (this.type() === 'password') {
      return this.passwordVisible() ? 'text' : 'password';
    }
    return this.type();
  });

  private onChange: (val: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  writeValue(val: string | null): void {
    this.value.set(val ?? '');
  }

  registerOnChange(fn: (val: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }

  protected handleInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.value.set(target.value);
    this.onChange(target.value);
  }

  protected handleBlur(): void {
    this.onTouched();
  }

  protected togglePasswordVisibility(): void {
    this.passwordVisible.update((v) => !v);
  }
}
