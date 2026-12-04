import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';

import type { InvitationPreviewResponse } from '@core/auth/models/session.model';
import { AuthService } from '@core/auth/services/auth.service';
import { SessionService } from '@core/auth/services/session.service';
import { landingUrlForRoles } from '@core/permissions/constants/role-landing';
import { ButtonComponent, IconComponent, InputFieldComponent } from '@shared/components';
import { APP_URLS } from '@shared/constants/route-paths';
import { isAppError } from '@shared/models/app-error.model';

import { LoginHeroComponent } from '../../components/login-hero/login-hero.component';

const MIN_PASSWORD_LENGTH = 10;

/**
 * Aceptación de invitaciones de `api-stos` (`/accept-invitation#token=...`):
 * - `GET  /api/auth/invitations/preview`
 * - `POST /api/auth/invitations/accept` (usuario sin cuenta)
 * - `POST /api/auth/invitations/claim`  (usuario existente)
 */
@Component({
  selector: 'sg-accept-invitation-page',
  imports: [ReactiveFormsModule, RouterLink, LoginHeroComponent, IconComponent, InputFieldComponent, ButtonComponent],
  templateUrl: './accept-invitation.page.html',
  styleUrl: './accept-invitation.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AcceptInvitationPage implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly loginUrl = APP_URLS.auth.login;
  protected readonly loading = signal(true);
  protected readonly submitting = signal(false);
  protected readonly token = signal<string | null>(null);
  protected readonly preview = signal<InvitationPreviewResponse | null>(null);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly registerSubmitted = signal(false);
  protected readonly loginSubmitted = signal(false);

  protected readonly isAuthenticated = this.session.isAuthenticated;
  protected readonly currentUserEmail = computed(() => this.session.user()?.email ?? null);
  protected readonly isEmailMismatch = computed(() => {
    const invEmail = this.preview()?.email.toLowerCase();
    const userEmail = this.currentUserEmail()?.toLowerCase();
    return Boolean(this.isAuthenticated() && invEmail && userEmail && invEmail !== userEmail);
  });

  protected readonly registerForm = new FormGroup({
    firstName: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    lastName: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(MIN_PASSWORD_LENGTH)],
    }),
    confirmPassword: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  protected readonly claimLoginForm = new FormGroup({
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  ngOnInit(): void {
    const resolvedToken = this.extractToken();
    if (!resolvedToken) {
      this.loading.set(false);
      this.errorMessage.set('El enlace de invitación no contiene un token válido.');
      return;
    }

    this.token.set(resolvedToken);
    this.authService.previewInvitation(resolvedToken).subscribe({
      next: (data) => {
        this.preview.set(data);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.errorMessage.set(
          isAppError(error) ? error.userMessage : 'La invitación es inválida o ya expiró.',
        );
      },
    });
  }

  protected get firstNameError(): string | undefined {
    const ctrl = this.registerForm.controls.firstName;
    return (ctrl.touched || this.registerSubmitted()) && ctrl.invalid
      ? 'Ingresa tu nombre.'
      : undefined;
  }

  protected get lastNameError(): string | undefined {
    const ctrl = this.registerForm.controls.lastName;
    return (ctrl.touched || this.registerSubmitted()) && ctrl.invalid
      ? 'Ingresa tus apellidos.'
      : undefined;
  }

  protected get registerPasswordError(): string | undefined {
    const ctrl = this.registerForm.controls.password;
    if (!(ctrl.touched || this.registerSubmitted()) || ctrl.valid) return undefined;
    if (ctrl.hasError('required')) return 'Ingresa una contraseña.';
    return `Debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  }

  protected get registerConfirmError(): string | undefined {
    const ctrl = this.registerForm.controls.confirmPassword;
    if (!(ctrl.touched || this.registerSubmitted())) return undefined;
    if (ctrl.hasError('required')) return 'Confirma tu contraseña.';
    if (ctrl.value !== this.registerForm.controls.password.value) {
      return 'Las contraseñas no coinciden.';
    }
    return undefined;
  }

  protected get claimPasswordError(): string | undefined {
    const ctrl = this.claimLoginForm.controls.password;
    return (ctrl.touched || this.loginSubmitted()) && ctrl.invalid
      ? 'Ingresa tu contraseña para aceptar la invitación.'
      : undefined;
  }

  protected submitAcceptNew(): void {
    const tok = this.token();
    if (!tok || this.submitting()) return;

    this.registerSubmitted.set(true);
    this.errorMessage.set(null);

    if (
      this.registerForm.invalid ||
      this.registerForm.controls.confirmPassword.value !== this.registerForm.controls.password.value
    ) {
      this.registerForm.markAllAsTouched();
      return;
    }

    const { firstName, lastName, password } = this.registerForm.getRawValue();
    this.submitting.set(true);

    this.authService
      .acceptInvitation({
        token: tok,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        password,
      })
      .subscribe({
        next: (payload) => {
          this.submitting.set(false);
          if (payload.ctx === 'none' || !payload.activeContext) {
            void this.router.navigateByUrl(APP_URLS.auth.selectContext);
            return;
          }
          void this.router.navigateByUrl(landingUrlForRoles(payload.user.roles));
        },
        error: (error: unknown) => {
          this.submitting.set(false);
          this.errorMessage.set(
            isAppError(error) ? error.userMessage : 'No pudimos completar tu registro.',
          );
        },
      });
  }

  protected submitClaimAuthenticated(): void {
    const tok = this.token();
    if (!tok || this.submitting()) return;

    this.submitting.set(true);
    this.errorMessage.set(null);
    this.claimAndEnter(tok);
  }

  protected submitLoginAndClaim(): void {
    const tok = this.token();
    const email = this.preview()?.email;
    if (!tok || !email || this.submitting()) return;

    this.loginSubmitted.set(true);
    this.errorMessage.set(null);

    if (this.claimLoginForm.invalid) {
      this.claimLoginForm.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    const password = this.claimLoginForm.controls.password.value;

    this.authService
      .login({ email, password, remember: true })
      .pipe(switchMap(() => this.authService.claimInvitation(tok)))
      .subscribe({
        next: (res) => {
          this.enterClaimedTenant(res.tenantId, res.contexts);
        },
        error: (error: unknown) => {
          this.submitting.set(false);
          this.errorMessage.set(
            isAppError(error) ? error.userMessage : 'No pudimos aceptar la invitación.',
          );
        },
      });
  }

  protected switchAccount(): void {
    this.authService.logout().subscribe({
      next: () => {
        this.errorMessage.set(null);
      },
    });
  }

  private claimAndEnter(tok: string): void {
    this.authService.claimInvitation(tok).subscribe({
      next: (res) => {
        this.enterClaimedTenant(res.tenantId, res.contexts);
      },
      error: (error: unknown) => {
        this.submitting.set(false);
        this.errorMessage.set(
          isAppError(error) ? error.userMessage : 'No pudimos aceptar la invitación.',
        );
      },
    });
  }

  private enterClaimedTenant(
    tenantId: string,
    contexts: readonly import('@core/auth/models/session.model').ContextOption[],
  ): void {
    const target = contexts.find((ctx) => ctx.type === 'tenant' && ctx.tenantId === tenantId);
    if (!target) {
      this.submitting.set(false);
      void this.router.navigateByUrl(APP_URLS.auth.selectContext);
      return;
    }

    this.authService.selectContext(target).subscribe({
      next: (snapshot) => {
        this.submitting.set(false);
        void this.router.navigateByUrl(landingUrlForRoles(snapshot.user.roles));
      },
      error: () => {
        this.submitting.set(false);
        void this.router.navigateByUrl(APP_URLS.auth.selectContext);
      },
    });
  }

  private extractToken(): string | null {
    if (typeof window !== 'undefined' && window.location.hash) {
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      const hashToken = hashParams.get('token')?.trim();
      if (hashToken) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
        return hashToken;
      }
    }

    return this.route.snapshot.queryParamMap.get('token')?.trim() ?? null;
  }
}
