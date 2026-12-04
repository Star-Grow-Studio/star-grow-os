import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';

import { userDisplayName } from '@core/auth/models/user.model';
import { AuthService } from '@core/auth/services/auth.service';
import { SessionService } from '@core/auth/services/session.service';
import { AppConfigService } from '@core/config/services/app-config.service';
import { STORAGE_KEYS } from '@core/storage/storage-keys';
import { StorageService } from '@core/storage/services/storage.service';
import { AppHeaderComponent } from '@shared/components/app-header/app-header.component';
import { BadgeComponent } from '@shared/components/badge/badge.component';
import { SidebarComponent } from '@shared/components/sidebar/sidebar.component';
import { APP_URLS } from '@shared/constants/route-paths';

import { PLATFORM_NAVIGATION } from './navigation/platform.navigation';

/**
 * Layout del área de plataforma (`/platform`).
 *
 * Reutiliza los mismos componentes de shell que el layout de tenant: la
 * diferencia es la navegación y el contexto mostrado, no la estructura.
 */
@Component({
  selector: 'sg-platform-layout',
  imports: [RouterOutlet, RouterLink, AppHeaderComponent, BadgeComponent, SidebarComponent],
  templateUrl: './platform-layout.component.html',
  styleUrl: './platform-layout.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlatformLayoutComponent {
  private readonly sessionService = inject(SessionService);
  private readonly authService = inject(AuthService);
  private readonly config = inject(AppConfigService);
  private readonly storage = inject(StorageService);
  private readonly router = inject(Router);

  protected readonly sidebarOpen = signal(false);
  /** Rail de iconos (escritorio), recordado entre sesiones. */
  protected readonly sidebarCollapsed = signal(false);
  protected readonly items = PLATFORM_NAVIGATION;
  protected readonly brandName = this.config.appName;
  protected readonly version = computed(() => `v${this.config.value.version}`);
  protected readonly selectContextUrl = APP_URLS.auth.selectContext;
  protected readonly hasMultipleContexts = computed(
    () => this.sessionService.contexts().length > 1,
  );
  protected readonly userName = computed(() => {
    const user = this.sessionService.user();

    return user ? userDisplayName(user) : '';
  });
  protected readonly avatarUrl = computed(() => this.sessionService.user()?.avatarUrl);

  constructor() {
    this.sidebarCollapsed.set(
      this.storage.read<boolean>(STORAGE_KEYS.sidebarCollapsed) ?? false,
    );
  }

  protected toggleSidebar(): void {
    this.sidebarOpen.update((open) => !open);
  }

  protected closeSidebar(): void {
    this.sidebarOpen.set(false);
  }

  protected handleCollapsedChange(collapsed: boolean): void {
    this.sidebarCollapsed.set(collapsed);
    this.storage.write(STORAGE_KEYS.sidebarCollapsed, collapsed);
  }

  protected signOut(): void {
    this.authService.logout().subscribe(() => {
      void this.router.navigateByUrl(APP_URLS.auth.login);
    });
  }
}
