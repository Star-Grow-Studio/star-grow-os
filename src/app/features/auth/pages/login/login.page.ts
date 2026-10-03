import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { AuthService } from '@core/auth/services/auth.service';
import { AppConfigService } from '@core/config/services/app-config.service';
import { landingUrlForRoles } from '@core/permissions/constants/role-landing';
import { QUERY_PARAMS } from '@shared/constants/route-paths';
import { isAppError } from '@shared/models/app-error.model';
import type { DemoAccount } from '@core/auth/mocks/mock-auth-api.service';
import type { User } from '@core/auth/models/user.model';

/** Longitud mínima aceptada en el cliente (el backend aplica su propia regla). */
const MIN_PASSWORD_LENGTH = 4;

interface LoginFormControls {
  readonly email: FormControl<string>;
  readonly password: FormControl<string>;
  readonly remember: FormControl<boolean>;
}

/**
 * Página de inicio de sesión.
 *
 * Es la única vista con formulario en esta etapa: existe para validar el flujo
 * completo (auth → sesión → guards → tenant) y no contiene lógica de negocio.
 */
@Component({
  selector: 'sg-login-page',
  imports: [ReactiveFormsModule],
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

  /** Con backend simulado se cargan las cuentas demo (chunk aparte, sólo en dev). */
  protected readonly demoAccounts = signal<readonly DemoAccount[]>([]);

  protected readonly form = new FormGroup<LoginFormControls>({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(MIN_PASSWORD_LENGTH)],
    }),
    remember: new FormControl(true, { nonNullable: true }),
  });

  constructor() {
    if (this.config.isEnabled('useMockBackend')) {
      void this.loadDemoAccounts();
    }
  }

  protected submit(): void {
    if (this.submitting()) {
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();

      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);

    this.authService.login(this.form.getRawValue()).subscribe({
      next: (user: User) => {
        void this.router.navigateByUrl(this.redirectUrl(user));
      },
      error: (error: unknown) => {
        this.submitting.set(false);
        this.errorMessage.set(describeLoginError(error));
      },
    });
  }

  private async loadDemoAccounts(): Promise<void> {
    const module = await import('@core/auth/mocks/mock-auth-api.service');
    this.demoAccounts.set(module.DEMO_ACCOUNTS);
  }

  /**
   * Destino tras iniciar sesión.
   *
   * Prioriza `?redirect=` cuando apunta a una ruta interna (la que el usuario
   * intentó abrir antes de autenticarse); si no, usa el inicio de su rol, de
   * modo que el equipo de plataforma entra a `/platform/tenants` y el resto de
   * roles al área de su empresa.
   */
  private redirectUrl(user: User): string {
    const redirect = this.route.snapshot.queryParamMap.get(QUERY_PARAMS.redirect);

    return redirect && redirect.startsWith('/') ? redirect : landingUrlForRoles(user.roles);
  }
}

/** Mensaje seguro para el usuario a partir del error normalizado. */
function describeLoginError(error: unknown): string {
  if (isAppError(error)) {
    return error.kind === 'unauthorized' ? 'Correo o contraseña incorrectos.' : error.userMessage;
  }

  return 'No pudimos iniciar sesión. Inténtalo de nuevo.';
}
