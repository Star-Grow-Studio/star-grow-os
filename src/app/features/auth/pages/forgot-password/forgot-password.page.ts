import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '@core/auth/services/auth.service';
import { ButtonComponent, IconComponent, InputFieldComponent } from '@shared/components';
import { APP_URLS } from '@shared/constants/route-paths';
import { isAppError } from '@shared/models/app-error.model';

import { LoginHeroComponent } from '../../components/login-hero/login-hero.component';

type RecoveryStep = 'request' | 'reset' | 'done';

const MIN_NEW_PASSWORD_LENGTH = 10;

/**
 * Flujo de recuperación de contraseña en dos pasos contra `api-stos`:
 * 1. `POST /api/auth/password/forgot` (envía OTP de 6 dígitos al correo / log en dev).
 * 2. `POST /api/auth/password/reset` (valida OTP + nueva contraseña).
 */
@Component({
  selector: 'sg-forgot-password-page',
  imports: [ReactiveFormsModule, RouterLink, LoginHeroComponent, IconComponent, InputFieldComponent, ButtonComponent],
  templateUrl: './forgot-password.page.html',
  styleUrl: './forgot-password.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ForgotPasswordPage {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly loginUrl = APP_URLS.auth.login;
  protected readonly step = signal<RecoveryStep>('request');
  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly infoMessage = signal<string | null>(null);
  protected readonly requestSubmitted = signal(false);
  protected readonly resetSubmitted = signal(false);

  protected readonly requestForm = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
  });

  protected readonly resetForm = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    code: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/^\d{6}$/)],
    }),
    newPassword: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(MIN_NEW_PASSWORD_LENGTH)],
    }),
    confirmPassword: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  protected get requestEmailError(): string | undefined {
    const ctrl = this.requestForm.controls.email;
    if (!(ctrl.touched || this.requestSubmitted()) || ctrl.valid) return undefined;
    if (ctrl.hasError('required')) return 'El correo electrónico es requerido.';
    if (ctrl.hasError('email')) return 'Ingresa un correo válido.';
    return undefined;
  }

  protected get resetCodeError(): string | undefined {
    const ctrl = this.resetForm.controls.code;
    if (!(ctrl.touched || this.resetSubmitted()) || ctrl.valid) return undefined;
    return 'El código debe tener exactamente 6 dígitos.';
  }

  protected get resetPasswordError(): string | undefined {
    const ctrl = this.resetForm.controls.newPassword;
    if (!(ctrl.touched || this.resetSubmitted()) || ctrl.valid) return undefined;
    if (ctrl.hasError('required')) return 'Ingresa una nueva contraseña.';
    return `Debe tener al menos ${MIN_NEW_PASSWORD_LENGTH} caracteres.`;
  }

  protected get resetConfirmError(): string | undefined {
    const ctrl = this.resetForm.controls.confirmPassword;
    if (!(ctrl.touched || this.resetSubmitted())) return undefined;
    if (ctrl.hasError('required')) return 'Confirma la contraseña.';
    if (ctrl.value !== this.resetForm.controls.newPassword.value) {
      return 'Las contraseñas no coinciden.';
    }
    return undefined;
  }

  protected submitRequest(): void {
    if (this.submitting()) return;
    this.requestSubmitted.set(true);
    this.errorMessage.set(null);

    if (this.requestForm.invalid) {
      this.requestForm.markAllAsTouched();
      return;
    }

    const email = this.requestForm.controls.email.value.trim();
    this.submitting.set(true);

    this.authService.forgotPassword({ email }).subscribe({
      next: (res) => {
        this.submitting.set(false);
        this.resetForm.controls.email.setValue(email);
        this.infoMessage.set(res.message);
        this.step.set('reset');
      },
      error: (error: unknown) => {
        this.submitting.set(false);
        this.errorMessage.set(
          isAppError(error) ? error.userMessage : 'No pudimos enviar el código de verificación.',
        );
      },
    });
  }

  protected goToResetWithEmail(): void {
    const email = this.requestForm.controls.email.value.trim();
    if (email) {
      this.resetForm.controls.email.setValue(email);
    }
    this.errorMessage.set(null);
    this.step.set('reset');
  }

  protected submitReset(): void {
    if (this.submitting()) return;
    this.resetSubmitted.set(true);
    this.errorMessage.set(null);

    if (
      this.resetForm.invalid ||
      this.resetForm.controls.confirmPassword.value !== this.resetForm.controls.newPassword.value
    ) {
      this.resetForm.markAllAsTouched();
      return;
    }

    const { email, code, newPassword } = this.resetForm.getRawValue();
    this.submitting.set(true);

    this.authService.resetPassword({ email: email.trim(), code: code.trim(), newPassword }).subscribe({
      next: (res) => {
        this.submitting.set(false);
        this.infoMessage.set(res.message);
        this.step.set('done');
      },
      error: (error: unknown) => {
        this.submitting.set(false);
        this.errorMessage.set(
          isAppError(error) ? error.userMessage : 'No pudimos restablecer la contraseña.',
        );
      },
    });
  }

  protected goToLogin(): void {
    void this.router.navigateByUrl(APP_URLS.auth.login);
  }
}
