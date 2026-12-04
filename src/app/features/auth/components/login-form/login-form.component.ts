import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Output,
  computed,
  input,
  signal,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { ButtonComponent, CheckboxComponent, IconComponent, InputFieldComponent } from '@shared/components';
import { APP_URLS } from '@shared/constants/route-paths';
import type { LoginFormData } from '../../models/login-form.model';

interface LoginFormControls {
  readonly email: FormControl<string>;
  readonly password: FormControl<string>;
  readonly remember: FormControl<boolean>;
}

const DEFAULT_MIN_PASSWORD_LENGTH = 4;

/**
 * Presentational form component for user credentials input.
 * Composed entirely of atomic UI design system components (InputField, Checkbox, Button).
 */
@Component({
  selector: 'sg-login-form',
  imports: [ReactiveFormsModule, RouterLink, IconComponent, InputFieldComponent, CheckboxComponent, ButtonComponent],
  templateUrl: './login-form.component.html',
  styleUrl: './login-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginFormComponent {
  readonly minPasswordLength = input(DEFAULT_MIN_PASSWORD_LENGTH);
  readonly isSubmitting = input(false);
  readonly errorMessage = input<string | null>(null);

  @Output() readonly formSubmitted = new EventEmitter<LoginFormData>();

  protected readonly forgotPasswordUrl = APP_URLS.auth.forgotPassword;
  protected readonly formSubmittedAttempt = signal(false);

  protected readonly form = new FormGroup<LoginFormControls>({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(DEFAULT_MIN_PASSWORD_LENGTH)],
    }),
    remember: new FormControl(true, { nonNullable: true }),
  });

  protected get emailControl(): FormControl<string> {
    return this.form.controls.email;
  }

  protected get passwordControl(): FormControl<string> {
    return this.form.controls.password;
  }

  protected readonly emailErrorMessage = computed(() => {
    const ctrl = this.emailControl;
    const shouldShow = (ctrl.touched || this.formSubmittedAttempt()) && ctrl.invalid;
    if (!shouldShow) return undefined;
    if (ctrl.hasError('required')) return 'El correo electrónico es requerido.';
    if (ctrl.hasError('email')) return 'Ingresa un formato de correo válido.';
    return undefined;
  });

  protected readonly passwordErrorMessage = computed(() => {
    const ctrl = this.passwordControl;
    const shouldShow = (ctrl.touched || this.formSubmittedAttempt()) && ctrl.invalid;
    if (!shouldShow) return undefined;
    if (ctrl.hasError('required')) return 'La contraseña es requerida.';
    if (ctrl.hasError('minlength')) {
      return `La contraseña debe tener al menos ${this.minPasswordLength()} caracteres.`;
    }
    return undefined;
  });

  protected onSubmit(): void {
    if (this.isSubmitting()) {
      return;
    }

    this.formSubmittedAttempt.set(true);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.formSubmitted.emit(this.form.getRawValue());
  }

  /**
   * Pre-fills form fields (e.g. for testing or demo accounts).
   */
  public patchCredentials(credentials: Partial<LoginFormData>): void {
    this.form.patchValue(credentials);
  }
}
