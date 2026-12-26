import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';

import { userDisplayName } from '@core/auth/models/user.model';
import { SessionService } from '@core/auth/services/session.service';
import { AppConfigService } from '@core/config/services/app-config.service';
import { RouteContextService } from '@core/navigation/services/route-context.service';
import { STORAGE_KEYS } from '@core/storage/storage-keys';
import { StorageService } from '@core/storage/services/storage.service';
import { ThemeService } from '@core/theme/services/theme.service';
import { UserMenuComponent } from '@layouts/tenant/components/user-menu/user-menu.component';
import { AppHeaderComponent } from '@shared/components/app-header/app-header.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import type { IconName } from '@shared/components/icon/icon-registry';
import { SidebarComponent } from '@shared/components/sidebar/sidebar.component';
import { APP_URLS } from '@shared/constants/route-paths';
import { isNavItemActive, normalizeUrl } from '@shared/utils/navigation.util';

import { PLATFORM_NAVIGATION } from './navigation/platform.navigation';

/**
 * Layout del área de plataforma (`/platform`).
 *
 * Reutiliza la misma estructura de shell, cabecera contextual y menú de cuenta
 * que el layout de tenant, adaptada a la consola de operación del SaaS.
 */
@Component({
  selector: 'sg-platform-layout',
  imports: [
    RouterOutlet,
    RouterLink,
    AppHeaderComponent,
    IconComponent,
    SidebarComponent,
    UserMenuComponent,
  ],
  templateUrl: './platform-layout.component.html',
  styleUrl: './platform-layout.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlatformLayoutComponent {
  private readonly sessionService = inject(SessionService);
  private readonly config = inject(AppConfigService);
  private readonly routeContext = inject(RouteContextService);
  private readonly storage = inject(StorageService);

  protected readonly sidebarOpen = signal(false);
  /** Rail de iconos (escritorio), recordado entre sesiones. */
  protected readonly sidebarCollapsed = signal(false);
  protected readonly items = PLATFORM_NAVIGATION;
  protected readonly brandName = this.config.appName;
  protected readonly selectContextUrl = APP_URLS.auth.selectContext;
  protected readonly hasMultipleContexts = computed(
    () => this.sessionService.contexts().length > 1,
  );
  protected readonly userName = computed(() => {
    const user = this.sessionService.user();

    return user ? userDisplayName(user) : '';
  });
  protected readonly userMeta = computed(
    () => this.sessionService.backendRole()?.name ?? 'Equipo Star Grow Studio',
  );
  protected readonly avatarUrl = computed(() => this.sessionService.user()?.avatarUrl);

  protected readonly pageTitle = computed(() => {
    const rawTitle = this.routeContext.title();
    if (rawTitle) {
      return rawTitle.replace(/\s*·\s*(OPERA|Star Grow OS)/gi, '').trim();
    }

    return 'Plataforma';
  });

  protected readonly headerContext = computed<{
    readonly icon?: IconName;
    readonly parentLabel?: string;
    readonly parentRoute?: string;
  }>(() => {
    const currentUrl = this.routeContext.url();
    const normalizedCurrent = normalizeUrl(currentUrl);
    const activeParent = this.items.find((item) => isNavItemActive(item, currentUrl));

    if (!activeParent) {
      return {
        icon: 'shield',
        parentLabel: 'Plataforma',
        parentRoute: APP_URLS.platform.tenants,
      };
    }

    const parentNormalized = normalizeUrl(activeParent.route);
    const isNestedRoute = normalizedCurrent !== parentNormalized;

    return {
      icon: activeParent.icon,
      parentLabel: isNestedRoute ? activeParent.label : 'Plataforma',
      parentRoute: isNestedRoute ? activeParent.route : APP_URLS.platform.tenants,
    };
  });

  constructor() {
    // La consola no es de ninguna empresa: usa la marca de la plataforma.
    inject(ThemeService).reset();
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
}
