import {
  ChangeDetectionStrategy,
  Component,
  forwardRef,
  input,
  signal,
} from '@angular/core';
import { NG_VALUE_ACCESSOR, type ControlValueAccessor } from '@angular/forms';

import { IconComponent } from '@shared/components/icon/icon.component';

/**
 * Reusable UI Checkbox component implementing ControlValueAccessor.
 * Follows SRP by handling state, focus, and accessible checkbox representation.
 */
@Component({
  selector: 'sg-checkbox',
  imports: [IconComponent],
  templateUrl: './checkbox.component.html',
  styleUrl: './checkbox.component.scss',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => CheckboxComponent),
      multi: true,
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CheckboxComponent implements ControlValueAccessor {
  readonly label = input<string | undefined>();

  protected readonly value = signal(false);
  protected readonly disabled = signal(false);

  private onChange: (val: boolean) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  writeValue(val: boolean | null): void {
    this.value.set(Boolean(val));
  }

  registerOnChange(fn: (val: boolean) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }

  protected handleChange(event: Event): void {
    const target = event.target as HTMLInputElement;
    const isChecked = target.checked;
    this.value.set(isChecked);
    this.onChange(isChecked);
  }

  protected handleBlur(): void {
    this.onTouched();
  }
}
