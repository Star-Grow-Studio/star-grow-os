import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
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
import { UserMenuComponent } from '@layouts/tenant/components/user-menu/user-menu.component';
import { TenantNavigationService, roleLabel } from '@layouts/tenant/navigation';
import { AppHeaderComponent } from '@shared/components/app-header/app-header.component';
import {
  NotificationsMenuComponent,
  type NotificationMenuEntry,
} from '@shared/components/notifications-menu/notifications-menu.component';
import { SearchFieldComponent } from '@shared/components/search-field/search-field.component';
import { SidebarComponent } from '@shared/components/sidebar/sidebar.component';
import { APP_URLS } from '@shared/constants/route-paths';
import { formatRelativeTime } from '@shared/utils/date.util';
import { flattenNavItems } from '@shared/utils/navigation.util';

/**
 * Layout del área privada del tenant (`/app`).
 *
 * Un único layout sirve a todos los roles y a todos los clientes: la navegación
 * (rol + permisos + módulos contratados), la marca y el contenido se construyen
 * a partir del contexto activo, no de variantes duplicadas.
 *
 * Cada feature se limita a renderizar su página: el sidebar, el navbar y el
 * marco de contenido son siempre los mismos.
 */
@Component({
  selector: 'sg-tenant-layout',
  imports: [
    RouterOutlet,
    AppHeaderComponent,
    NotificationsMenuComponent,
    SearchFieldComponent,
    SidebarComponent,
    UserMenuComponent,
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

  /** Drawer de navegación (móvil). */
  protected readonly sidebarOpen = signal(false);
  /** Rail de iconos (escritorio); se recuerda entre sesiones. */
  protected readonly sidebarCollapsed = signal(false);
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

  /** Título del navbar: el declarado por la ruta activa. */
  protected readonly pageTitle = computed(() => this.routeContext.title() || this.brandName());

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
    this.sidebarCollapsed.set(this.storage.read<boolean>(STORAGE_KEYS.sidebarCollapsed) ?? false);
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

  /**
   * Búsqueda del navbar.
   *
   * Busca en la navegación disponible (ya filtrada por rol, permisos y módulos)
   * y lleva al usuario a la sección. Cuando exista API de búsqueda, este método
   * pasará a consultarla sin cambiar la interfaz.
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
      void this.router.navigateByUrl(match.route);

      return;
    }

    this.notifications.info(`No encontramos ninguna sección para «${query.trim()}».`);
  }
}
