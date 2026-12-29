import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { userDisplayName } from '@core/auth/models/user.model';
import { AuthService } from '@core/auth/services/auth.service';
import { SessionService } from '@core/auth/services/session.service';
import { NotificationFeedService } from '@core/notifications/services/notification-feed.service';
import { Outbox } from '@core/offline/outbox.service';
import { PermissionService } from '@core/permissions/services/permission.service';
import { TenantService } from '@core/tenant/services/tenant.service';
import type { ThemeMode } from '@core/theme/models/theme.model';
import { ThemeService } from '@core/theme/services/theme.service';
import { roleLabel } from '@layouts/tenant/navigation';
import { AvatarComponent } from '@shared/components/avatar/avatar.component';
import { BadgeComponent } from '@shared/components/badge/badge.component';
import { ConfirmDialogComponent } from '@shared/components/confirm-dialog/confirm-dialog.component';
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
import { UnsavedChangesService } from '@shared/utils/unsaved-changes';

/** Modos de tema que puede elegir el usuario en el menú de cuenta. */
const THEME_OPTIONS: readonly SegmentedOption[] = [
  { value: 'light', label: 'Tema claro', icon: 'sun', hideLabel: true },
  { value: 'dark', label: 'Tema oscuro', icon: 'moon', hideLabel: true },
  { value: 'system', label: 'Tema del sistema', icon: 'device-desktop', hideLabel: true },
];

/**
 * Menú de cuenta del navbar (popover / modal de perfil).
 *
 * Resume la identidad del usuario activo, estado, rol y contexto (tenant o
 * plataforma), da acceso directo a sus secciones clave y permite alternar el
 * modo de tema o cerrar sesión.
 */
@Component({
  selector: 'sg-user-menu',
  imports: [
    AvatarComponent,
    BadgeComponent,
    ConfirmDialogComponent,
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
  readonly mode = input<'tenant' | 'platform'>('tenant');

  private readonly session = inject(SessionService);
  private readonly permissions = inject(PermissionService);
  private readonly auth = inject(AuthService);
  private readonly theme = inject(ThemeService);
  private readonly router = inject(Router);
  private readonly tenantService = inject(TenantService);
  private readonly feedService = inject(NotificationFeedService);

  protected readonly notificationsUrl = APP_URLS.app.notifications;
  protected readonly settingsUrl = APP_URLS.app.settings;
  protected readonly platformUrl = APP_URLS.platform.tenants;
  protected readonly plansUrl = APP_URLS.platform.plans;
  protected readonly featuresUrl = APP_URLS.platform.features;
  protected readonly selectContextUrl = APP_URLS.auth.selectContext;

  protected readonly themeOptions = THEME_OPTIONS;
  protected readonly themeControl = new FormControl<ThemeMode>(this.theme.themeMode(), {
    nonNullable: true,
  });

  protected readonly isPlatformMode = computed(() => this.mode() === 'platform');
  protected readonly userName = computed(() => {
    const user = this.session.user();

    return user ? userDisplayName(user) : 'Usuario';
  });
  protected readonly email = computed(() => this.session.user()?.email ?? '');
  protected readonly avatarUrl = computed(() => this.session.user()?.avatarUrl);
  protected readonly roleName = computed(
    () => this.session.backendRole()?.name ?? roleLabel(this.permissions.primaryRole()),
  );
  protected readonly tenantName = computed(
    () => this.session.backendTenant()?.name ?? this.tenantService.tenant()?.name ?? '',
  );
  protected readonly hasMultipleContexts = computed(() => this.session.contexts().length > 1);
  protected readonly unreadNotificationsCount = this.feedService.unreadCount;
  protected readonly isPlatformAdmin = this.permissions.isPlatformAdmin;
  protected readonly triggerLabel = computed(() => `Cuenta de ${this.userName()}`);

  constructor() {
    this.themeControl.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((mode) => this.theme.setThemeMode(mode));
  }

  protected readonly unsent = inject(Outbox).items;
  private readonly unsavedChanges = inject(UnsavedChangesService);
  protected readonly confirmingSignOut = signal(false);

  /** Con trabajo sin enviar se avisa primero: no saldrá hasta que vuelva a entrar. */
  protected async requestSignOut(): Promise<void> {
    if (!(await this.unsavedChanges.canLeave())) return;
    if (this.unsent().length) this.confirmingSignOut.set(true);
    else this.signOut();
  }

  /** Cierra la sesión local y vuelve al login. */
  protected signOut(): void {
    this.confirmingSignOut.set(false);
    this.auth.logout().subscribe(() => {
      void this.router.navigateByUrl(APP_URLS.auth.login);
    });
  }
}
