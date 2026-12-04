import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';

import { AuthService } from '@core/auth/services/auth.service';
import { SessionService } from '@core/auth/services/session.service';
import { landingUrlForRoles } from '@core/permissions/constants/role-landing';
import { ButtonComponent, IconComponent, InputFieldComponent } from '@shared/components';
import { APP_URLS } from '@shared/constants/route-paths';
import { isAppError } from '@shared/models/app-error.model';

import { LoginHeroComponent } from '../../components/login-hero/login-hero.component';

const MIN_NEW_PASSWORD_LENGTH = 10;

interface ChangePasswordControls {
  readonly currentPassword: FormControl<string>;
  readonly newPassword: FormControl<string>;
  readonly confirmPassword: FormControl<string>;
}

/**
 * Cambio de contraseña de sesión (`POST /api/auth/password/change`).
 * Cubre tanto el cambio obligatorio cuando `mustChangePassword` es `true` como
 * el cambio voluntario.
 */
@Component({
  selector: 'sg-change-password-page',
  imports: [ReactiveFormsModule, LoginHeroComponent, IconComponent, InputFieldComponent, ButtonComponent],
  templateUrl: './change-password.page.html',
  styleUrl: './change-password.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChangePasswordPage {
  private readonly authService = inject(AuthService);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);

  protected readonly mustChange = this.session.mustChangePassword;
  protected readonly userEmail = computed(() => this.session.user()?.email ?? '');
  protected readonly submitting = signal(false);
  protected readonly submittedAttempt = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly form = new FormGroup<ChangePasswordControls>({
    currentPassword: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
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

  protected get currentError(): string | undefined {
    const ctrl = this.form.controls.currentPassword;
    if (!(ctrl.touched || this.submittedAttempt()) || ctrl.valid) return undefined;
    return 'Ingresa tu contraseña actual.';
  }

  protected get newPasswordError(): string | undefined {
    const ctrl = this.form.controls.newPassword;
    if (!(ctrl.touched || this.submittedAttempt()) || ctrl.valid) return undefined;
    if (ctrl.hasError('required')) return 'Ingresa una nueva contraseña.';
    if (ctrl.hasError('minlength')) {
      return `Debe tener al menos ${MIN_NEW_PASSWORD_LENGTH} caracteres.`;
    }
    return undefined;
  }

  protected get confirmError(): string | undefined {
    const ctrl = this.form.controls.confirmPassword;
    const touched = ctrl.touched || this.submittedAttempt();
    if (!touched) return undefined;
    if (ctrl.hasError('required')) return 'Confirma tu nueva contraseña.';
    if (ctrl.value !== this.form.controls.newPassword.value) {
      return 'Las contraseñas no coinciden.';
    }
    return undefined;
  }

  protected onSubmit(): void {
    if (this.submitting()) return;
    this.submittedAttempt.set(true);
    this.errorMessage.set(null);

    if (this.form.invalid || this.form.controls.confirmPassword.value !== this.form.controls.newPassword.value) {
      this.form.markAllAsTouched();
      return;
    }

    const { currentPassword, newPassword } = this.form.getRawValue();
    this.submitting.set(true);

    this.authService.changePassword({ currentPassword, newPassword }).subscribe({
      next: (snapshot) => {
        this.submitting.set(false);
        if (snapshot.ctx === 'none') {
          void this.router.navigateByUrl(APP_URLS.auth.selectContext);
          return;
        }
        void this.router.navigateByUrl(landingUrlForRoles(snapshot.user.roles));
      },
      error: (error: unknown) => {
        this.submitting.set(false);
        this.errorMessage.set(
          isAppError(error) ? error.userMessage : 'No pudimos actualizar tu contraseña.',
        );
      },
    });
  }

  protected signOut(): void {
    this.authService.logout().subscribe(() => {
      void this.router.navigateByUrl(APP_URLS.auth.login);
    });
  }
}
