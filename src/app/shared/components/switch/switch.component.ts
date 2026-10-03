import {
  ChangeDetectionStrategy,
  Component,
  forwardRef,
  input,
  signal,
} from '@angular/core';
import { NG_VALUE_ACCESSOR, type ControlValueAccessor } from '@angular/forms';

/**
 * Interruptor ON/OFF del design system.
 *
 * Se implementa como `<button role="switch">` para que teclado y lectores de
 * pantalla lo entiendan de forma nativa. El nombre accesible llega por `label`
 * y el estado visible por `caption` (por ejemplo «Activo» / «Inactivo»).
 */
@Component({
  selector: 'sg-switch',
  templateUrl: './switch.component.html',
  styleUrl: './switch.component.scss',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => SwitchComponent),
      multi: true,
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SwitchComponent implements ControlValueAccessor {
  readonly label = input.required<string>();
  readonly caption = input<string | undefined>();

  protected readonly value = signal(false);
  protected readonly disabled = signal(false);

  private onChange: (value: boolean) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  writeValue(value: boolean | null): void {
    this.value.set(value ?? false);
  }

  registerOnChange(fn: (value: boolean) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }

  protected toggle(): void {
    const next = !this.value();

    this.value.set(next);
    this.onChange(next);
    this.onTouched();
  }
}
