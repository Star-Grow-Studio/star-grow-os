import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { TwoFactorRequired } from '@core/auth/models/two-factor';
import type { AuthSessionPayload } from '@core/auth/models/session.model';
import type { DemoAccount } from '@core/auth/mocks/mock-auth-api.service';
import { AuthService } from '@core/auth/services/auth.service';
import { AppConfigService } from '@core/config/services/app-config.service';
import { landingUrlForRoles } from '@core/permissions/constants/role-landing';
import { ButtonComponent } from '@shared/components/button/button.component';
import { InputFieldComponent } from '@shared/components/input-field/input-field.component';
import { APP_URLS, QUERY_PARAMS } from '@shared/constants/route-paths';
import { isAppError } from '@shared/models/app-error.model';

import { LoginFormComponent } from '../../components/login-form/login-form.component';
import { LoginHeroComponent } from '../../components/login-hero/login-hero.component';
import type { LoginFormData } from '../../models/login-form.model';

const MIN_PASSWORD_LENGTH = 4;

/**
 * Smart container component for the authentication login view.
 *
 * Implements SOLID principles:
 * - Single Responsibility: Coordinates authentication flow, navigation and error states.
 * - Presentation is fully delegated to LoginFormComponent and LoginHeroComponent.
 * - Dependency Inversion: Interacts with abstracted AuthService, Router, and AppConfigService.
 */
@Component({
  selector: 'sg-login-page',
  imports: [ButtonComponent, FormsModule, InputFieldComponent, LoginFormComponent, LoginHeroComponent],
  templateUrl: './login.page.html',
  styleUrl: './login.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginPage {
  private readonly authService = inject(AuthService);
  private readonly config = inject(AppConfigService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly minPasswordLength = MIN_PASSWORD_LENGTH;
  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  /** Presente mientras falta el código de la app autenticadora. */
  protected readonly challenge = signal<string | null>(null);
  protected code = '';
  private remember: boolean | undefined;

  /** Holds demo accounts in development / mock environment. */
  protected readonly demoAccounts = signal<readonly DemoAccount[]>([]);

  constructor() {
    if (this.config.useMockAuth) {
      void this.loadDemoAccounts();
    }
  }

  protected onFormSubmitted(formData: LoginFormData): void {
    if (this.submitting()) {
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);

    this.remember = formData.remember;
    this.authService.login(formData).subscribe({
      next: (payload) => this.enter(payload),
      error: (error: unknown) => this.fail(error),
    });
  }

  protected submitCode(): void {
    const challenge = this.challenge();
    if (!challenge || this.submitting()) return;
    this.submitting.set(true);
    this.errorMessage.set(null);
    this.authService.loginWithCode(challenge, this.code.trim(), this.remember).subscribe({
      next: (payload) => this.enter(payload),
      error: (error: unknown) => this.fail(error),
    });
  }

  protected cancelCode(): void {
    this.challenge.set(null);
    this.errorMessage.set(null);
  }

  private fail(error: unknown): void {
    this.submitting.set(false);
    if (error instanceof TwoFactorRequired) {
      this.code = '';
      this.challenge.set(error.challenge);
      return;
    }
    this.errorMessage.set(
      isAppError(error) ? error.userMessage : 'No se pudo iniciar sesión. Comprueba tus datos.',
    );
  }

  private enter(payload: AuthSessionPayload): void {
    this.submitting.set(false);

    if (payload.mustChangePassword) {
      void this.router.navigateByUrl(APP_URLS.auth.changePassword);
      return;
    }

    if (payload.ctx === 'none' || !payload.activeContext) {
      void this.router.navigateByUrl(APP_URLS.auth.selectContext);
      return;
    }

    const returnUrl = this.route.snapshot.queryParamMap.get(QUERY_PARAMS.redirect);
    const destination =
      returnUrl && returnUrl.startsWith('/')
        ? returnUrl
        : landingUrlForRoles(payload.user.roles);

    void this.router.navigateByUrl(destination);
  }

  protected fillDemoAccount(account: DemoAccount, formRef: LoginFormComponent): void {
    formRef.patchCredentials({
      email: account.email,
      password: account.password,
    });
    this.errorMessage.set(null);
  }

  private async loadDemoAccounts(): Promise<void> {
    const { DEMO_ACCOUNTS } = await import('@core/auth/mocks/mock-auth-api.service');
    this.demoAccounts.set(DEMO_ACCOUNTS);
  }
}
