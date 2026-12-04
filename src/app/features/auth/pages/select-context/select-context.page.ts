import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

import type { ContextOption } from '@core/auth/models/session.model';
import { AuthService } from '@core/auth/services/auth.service';
import { SessionService } from '@core/auth/services/session.service';
import { landingUrlForRoles } from '@core/permissions/constants/role-landing';
import { ButtonComponent, IconComponent } from '@shared/components';
import { APP_URLS } from '@shared/constants/route-paths';
import { isAppError } from '@shared/models/app-error.model';

import { LoginHeroComponent } from '../../components/login-hero/login-hero.component';

/**
 * Selector de contexto de sesión (`platform` o uno de los `tenant` del usuario).
 * Se muestra tras el login cuando `contexts.length > 1` o cuando el usuario
 * desea cambiar de empresa/espacio de trabajo.
 */
@Component({
  selector: 'sg-select-context-page',
  imports: [LoginHeroComponent, IconComponent, ButtonComponent],
  templateUrl: './select-context.page.html',
  styleUrl: './select-context.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SelectContextPage implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);

  protected readonly contexts = this.session.contexts;
  protected readonly activeContext = this.session.activeContext;
  protected readonly userEmail = computed(() => this.session.user()?.email ?? '');
  protected readonly submittingKey = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);

  ngOnInit(): void {
    this.authService.loadContexts().subscribe({
      error: () => {
        // Conserva los contextos ya presentes en sesión si falla la recarga.
      },
    });
  }

  protected contextKey(option: ContextOption): string {
    return option.type === 'platform' ? 'platform' : `tenant:${option.tenantId}`;
  }

  protected isCurrentContext(option: ContextOption): boolean {
    const active = this.activeContext();
    if (!active || active.type !== option.type) {
      return false;
    }
    return option.type === 'platform' || (active.type === 'tenant' && active.tenantId === option.tenantId);
  }

  protected select(option: ContextOption): void {
    if (this.submittingKey()) {
      return;
    }

    const key = this.contextKey(option);
    this.submittingKey.set(key);
    this.errorMessage.set(null);

    this.authService.selectContext(option).subscribe({
      next: (snapshot) => {
        this.submittingKey.set(null);
        void this.router.navigateByUrl(landingUrlForRoles(snapshot.user.roles));
      },
      error: (error: unknown) => {
        this.submittingKey.set(null);
        this.errorMessage.set(
          isAppError(error) ? error.userMessage : 'No pudimos cambiar al contexto seleccionado.',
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
