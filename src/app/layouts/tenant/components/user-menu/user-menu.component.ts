import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { userDisplayName } from '@core/auth/models/user.model';
import { AuthService } from '@core/auth/services/auth.service';
import { SessionService } from '@core/auth/services/session.service';
import { PermissionService } from '@core/permissions/services/permission.service';
import type { ThemeMode } from '@core/theme/models/theme.model';
import { ThemeService } from '@core/theme/services/theme.service';
import { roleLabel } from '@layouts/tenant/navigation';
import { AvatarComponent } from '@shared/components/avatar/avatar.component';
import { BadgeComponent } from '@shared/components/badge/badge.component';
import {
  DropdownComponent,
  DropdownTriggerDirective,
} from '@shared/components/dropdown/dropdown.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import {
  SegmentedComponent,
  type SegmentedOption,
} from '@shared/components/segmented/segmented.component';
import { APP_URLS } from '@shared/constants/route-paths';

/** Modos de tema que puede elegir el usuario en el menú de cuenta. */
const THEME_OPTIONS: readonly SegmentedOption[] = [
  { value: 'light', label: 'Tema claro', icon: 'sun', hideLabel: true },
  { value: 'dark', label: 'Tema oscuro', icon: 'moon', hideLabel: true },
  { value: 'system', label: 'Tema del sistema', icon: 'device-desktop', hideLabel: true },
];

/**
 * Menú de cuenta del navbar.
 *
 * Resume quién ha iniciado sesión y su rol, agrupa las acciones de cuenta y
 * ofrece las preferencias de interfaz. La de tema no vive aquí: se delega en
 * `ThemeService`, que aplica y persiste el modo para toda la aplicación (y al
 * que responde también el branding del tenant).
 *
 * «Mi perfil» todavía no tiene vista propia: se muestra deshabilitado con la
 * etiqueta «Pronto» en lugar de simular una navegación que no lleva a ninguna
 * parte. El acceso al área de plataforma sólo aparece para el equipo de Star
 * Grow Studio.
 */
@Component({
  selector: 'sg-user-menu',
  imports: [
    AvatarComponent,
    BadgeComponent,
    DropdownComponent,
    DropdownTriggerDirective,
    IconComponent,
    ReactiveFormsModule,
    RouterLink,
    SegmentedComponent,
  ],
  templateUrl: './user-menu.component.html',
  styleUrl: './user-menu.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserMenuComponent {
  private readonly session = inject(SessionService);
  private readonly permissions = inject(PermissionService);
  private readonly auth = inject(AuthService);
  private readonly theme = inject(ThemeService);
  private readonly router = inject(Router);

  protected readonly settingsUrl = APP_URLS.app.settings;
  protected readonly platformUrl = APP_URLS.platform.tenants;

  protected readonly themeOptions = THEME_OPTIONS;
  protected readonly themeControl = new FormControl<ThemeMode>(this.theme.themeMode(), {
    nonNullable: true,
  });

  protected readonly userName = computed(() => {
    const user = this.session.user();

    return user ? userDisplayName(user) : '';
  });
  protected readonly email = computed(() => this.session.user()?.email ?? '');
  protected readonly avatarUrl = computed(() => this.session.user()?.avatarUrl);
  protected readonly roleName = computed(() => roleLabel(this.permissions.primaryRole()));
  protected readonly isPlatformAdmin = this.permissions.isPlatformAdmin;
  protected readonly triggerLabel = computed(() => `Cuenta de ${this.userName()}`);

  constructor() {
    // El tema es una preferencia de la aplicación, no de este menú: aquí sólo
    // se traduce la interacción del usuario.
    this.themeControl.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((mode) => this.theme.setThemeMode(mode));
  }

  /** Cierra la sesión local y vuelve al login. */
  protected signOut(): void {
    this.auth.logout().subscribe(() => {
      void this.router.navigateByUrl(APP_URLS.auth.login);
    });
  }
}
