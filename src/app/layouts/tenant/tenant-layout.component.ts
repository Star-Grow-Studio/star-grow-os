import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';

import { userDisplayName } from '@core/auth/models/user.model';
import { SessionService } from '@core/auth/services/session.service';
import { AppConfigService } from '@core/config/services/app-config.service';
import { RouteContextService } from '@core/navigation/services/route-context.service';
import { NotificationFeedService } from '@core/notifications/services/notification-feed.service';
import { NotificationService } from '@core/notifications/services/notification.service';
import { PermissionService } from '@core/permissions/services/permission.service';
import { STORAGE_KEYS } from '@core/storage/storage-keys';
import { StorageService } from '@core/storage/services/storage.service';
import { TenantService } from '@core/tenant/services/tenant.service';
import { ConnectionBannerComponent } from '@layouts/tenant/components/connection-banner/connection-banner.component';
import { UserMenuComponent } from '@layouts/tenant/components/user-menu/user-menu.component';
import { TenantNavigationService, roleLabel } from '@layouts/tenant/navigation';
import { AppHeaderComponent } from '@shared/components/app-header/app-header.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import type { IconName } from '@shared/components/icon/icon-registry';
import {
  NotificationsMenuComponent,
  type NotificationMenuEntry,
} from '@shared/components/notifications-menu/notifications-menu.component';
import {
  SearchFieldComponent,
  type QuickSearchSuggestion,
} from '@shared/components/search-field/search-field.component';
import { SidebarComponent } from '@shared/components/sidebar/sidebar.component';
import { APP_URLS } from '@shared/constants/route-paths';
import { formatRelativeTime } from '@shared/utils/date.util';
import { flattenNavItems, isNavItemActive, normalizeUrl } from '@shared/utils/navigation.util';
import { OfflineAssignmentsService } from '@features/assignments/services/offline-assignments.service';
import { ProjectPickerModalComponent } from '@features/projects/components/project-picker-modal/project-picker-modal.component';
import { ProjectNavigationCoordinator } from '@features/projects/services/project-navigation-coordinator.service';

/**
 * Layout del área privada del tenant (`/app`).
 *
 * Un único layout sirve a todos los roles y a todos los clientes: la navegación
 * (rol + permisos + módulos contratados), la marca y el contenido se construyen
 * a partir del contexto activo, no de variantes duplicadas.
 */
@Component({
  selector: 'sg-tenant-layout',
  imports: [
    RouterOutlet,
    AppHeaderComponent,
    ConnectionBannerComponent,
    IconComponent,
    NotificationsMenuComponent,
    SearchFieldComponent,
    SidebarComponent,
    UserMenuComponent,
    ProjectPickerModalComponent,
  ],
  providers: [TenantNavigationService],
  templateUrl: './tenant-layout.component.html',
  styleUrl: './tenant-layout.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TenantLayoutComponent {
  private readonly tenantService = inject(TenantService);
  private readonly sessionService = inject(SessionService);
  private readonly permissionService = inject(PermissionService);
  private readonly navigation = inject(TenantNavigationService);
  private readonly feed = inject(NotificationFeedService);
  private readonly notifications = inject(NotificationService);
  private readonly routeContext = inject(RouteContextService);
  private readonly storage = inject(StorageService);
  private readonly config = inject(AppConfigService);
  private readonly router = inject(Router);
  private readonly projectCoordinator = inject(ProjectNavigationCoordinator, { optional: true });

  private readonly globalSearchField = viewChild<SearchFieldComponent>('globalSearchField');

  /** Drawer de navegación (móvil). */
  protected readonly sidebarOpen = signal(false);
  /** Rail de iconos (escritorio); se recuerda entre sesiones. */
  protected readonly sidebarCollapsed = signal(false);
  /** Panel desplegable de búsqueda rápida en móvil. */
  protected readonly mobileSearchOpen = signal(false);
  protected readonly searchTerm = signal('');

  protected readonly items = this.navigation.items;
  protected readonly notificationsUrl = APP_URLS.app.notifications;

  protected readonly brandName = computed(
    () => this.tenantService.tenant()?.name ?? this.config.appName,
  );
  protected readonly logoUrl = computed(() => this.tenantService.branding()?.logoUrl);
  protected readonly brandColor = computed(() => this.tenantService.branding()?.colors.primary);

  protected readonly userName = computed(() => {
    const user = this.sessionService.user();

    return user ? userDisplayName(user) : '';
  });
  protected readonly userMeta = computed(() => roleLabel(this.permissionService.primaryRole()));
  protected readonly avatarUrl = computed(() => this.sessionService.user()?.avatarUrl);

  /** Título del navbar: el declarado por la ruta activa (sin sufijos de marca innecesarios). */
  protected readonly pageTitle = computed(() => {
    const rawTitle = this.routeContext.title();
    if (rawTitle) {
      return rawTitle.replace(/\s*·\s*(OPERA|Star Grow OS)/gi, '').trim();
    }
    return this.brandName();
  });

  /** Icono de sección y ruta padre para enriquecer la cabecera con contexto real. */
  protected readonly headerContext = computed<{
    readonly icon?: IconName;
    readonly parentLabel?: string;
    readonly parentRoute?: string;
  }>(() => {
    const currentUrl = this.routeContext.url();
    const normalizedCurrent = normalizeUrl(currentUrl);
    const activeParent = this.items().find((item) => isNavItemActive(item, currentUrl));

    if (!activeParent) {
      return {};
    }

    const parentNormalized = normalizeUrl(activeParent.route);
    const isNestedRoute = normalizedCurrent !== parentNormalized;

    return {
      icon: activeParent.icon,
      parentLabel: isNestedRoute ? activeParent.label : undefined,
      parentRoute: isNestedRoute ? activeParent.route : undefined,
    };
  });

  /** Lista plana de accesos rápidos permitidos para la búsqueda del navbar. */
  protected readonly quickSearchSuggestions = computed<readonly QuickSearchSuggestion[]>(() => {
    const result: QuickSearchSuggestion[] = [];

    for (const item of this.items()) {
      if (item.children && item.children.length > 0) {
        for (const child of item.children) {
          result.push({
            id: child.id,
            label: child.label,
            route: child.route,
            queryParams: child.queryParams,
            icon: child.icon ?? item.icon,
            group: item.label,
            action: child.action,
          });
        }
      } else {
        result.push({
          id: item.id,
          label: item.label,
          route: item.route,
          queryParams: item.queryParams,
          icon: item.icon,
          action: item.action,
        });
      }
    }

    return result;
  });

  /** Idioma y zona horaria del tenant: el formato de fechas depende de ellos. */
  private readonly formatContext = computed(() => {
    const settings = this.tenantService.settings();

    return {
      locale: settings?.locale ?? 'es',
      timezone: settings?.timezone,
    };
  });

  protected readonly notificationsLoading = this.feed.loading;
  protected readonly notificationEntries = computed<readonly NotificationMenuEntry[]>(() =>
    this.feed.notifications().map((item) => ({
      id: item.id,
      title: item.title,
      description: item.description,
      relativeTime: formatRelativeTime(item.occurredAt, this.formatContext()),
      tone: item.tone,
      read: item.read,
    })),
  );

  constructor() {
    inject(OfflineAssignmentsService);
    this.sidebarCollapsed.set(this.storage.read<boolean>(STORAGE_KEYS.sidebarCollapsed) ?? false);
  }

  @HostListener('document:keydown', ['$event'])
  protected handleShortcut(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();

      // En escritorio el buscador inline siempre está disponible; en móvil abrimos la barra superior.
      if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
        this.mobileSearchOpen.set(false);
        this.globalSearchField()?.focusInput();
      } else {
        this.openMobileSearch();
      }
    } else if (event.key === 'Escape' && this.mobileSearchOpen()) {
      this.closeMobileSearch();
    }
  }

  protected toggleSidebar(): void {
    this.sidebarOpen.update((open) => !open);
  }

  protected closeSidebar(): void {
    this.sidebarOpen.set(false);
  }

  protected openMobileSearch(): void {
    this.mobileSearchOpen.set(true);
    setTimeout(() => this.globalSearchField()?.focusInput(), 20);
  }

  protected closeMobileSearch(): void {
    this.mobileSearchOpen.set(false);
  }

  protected handleCollapsedChange(collapsed: boolean): void {
    this.sidebarCollapsed.set(collapsed);
    this.storage.write(STORAGE_KEYS.sidebarCollapsed, collapsed);
  }

  /** El feed se pide la primera vez que se abre la campana. */
  protected handleNotificationsOpen(open: boolean): void {
    if (open) {
      this.feed.load();
    }
  }

  protected markAllNotificationsRead(): void {
    this.feed.markAllAsRead();
  }

  protected handleNotificationSelected(entry: NotificationMenuEntry): void {
    this.feed.markAsRead(entry.id);

    const target = this.feed.notifications().find((item) => item.id === entry.id)?.route;

    if (target) {
      void this.router.navigateByUrl(target);
    }
  }

  protected handleSuggestionSelected(suggestion: QuickSearchSuggestion): void {
    this.searchTerm.set('');
    this.closeMobileSearch();

    if (suggestion.action === 'projects-areas') {
      this.projectCoordinator?.handleAreasNavigation('view-areas');
      return;
    }

    if (suggestion.action === 'projects-add-area') {
      this.projectCoordinator?.handleAreasNavigation('create-area');
      return;
    }

    void this.router.navigate([suggestion.route], {
      queryParams: suggestion.queryParams,
    });
  }

  /**
   * Búsqueda del navbar (respaldo cuando el usuario pulsa Enter manualmente).
   */
  protected submitSearch(query: string): void {
    const term = query.trim().toLowerCase();

    if (term.length === 0) {
      return;
    }

    const match = flattenNavItems(this.items()).find((item) =>
      item.label.toLowerCase().includes(term),
    );

    if (match) {
      this.searchTerm.set('');
      this.closeMobileSearch();
      void this.router.navigateByUrl(match.route);

      return;
    }

    this.notifications.info(`No encontramos ninguna sección para «${query.trim()}».`);
  }
}
