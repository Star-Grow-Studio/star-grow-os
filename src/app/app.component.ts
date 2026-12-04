import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  Router,
  RouterOutlet,
} from '@angular/router';
import { filter, take } from 'rxjs';

import { LoadingService } from '@core/loading/services/loading.service';
import { SplashService } from '@core/loading/services/splash.service';
import { LoadingOverlayComponent } from '@shared/components/loading-overlay/loading-overlay.component';
import { NotificationHostComponent } from '@shared/components/notification-host/notification-host.component';
import { SplashScreenComponent } from '@shared/components/splash-screen/splash-screen.component';

/**
 * Componente raíz de Star Grow OS.
 *
 * Compone la infraestructura transversal visible (splash screen de arranque y
 * cierre de sesión, indicador global de carga y notificaciones) y cede el resto
 * a los layouts del router.
 */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, LoadingOverlayComponent, NotificationHostComponent, SplashScreenComponent],
  template: `
    <sg-splash-screen
      [visible]="splashVisible()"
      [message]="splashMessage()"
      [subtitle]="splashSubtitle()"
    />
    <sg-loading-overlay [visible]="loading()" />
    <sg-notification-host />
    <router-outlet />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent {
  private readonly loadingService = inject(LoadingService);
  private readonly splashService = inject(SplashService);
  private readonly router = inject(Router);

  protected readonly loading = this.loadingService.loading;
  protected readonly splashVisible = this.splashService.visible;
  protected readonly splashMessage = this.splashService.message;
  protected readonly splashSubtitle = this.splashService.subtitle;

  constructor() {
    if (this.router.navigated) {
      this.splashService.completeBoot();
    } else {
      this.router.events
        .pipe(
          filter(
            (event) =>
              event instanceof NavigationEnd ||
              event instanceof NavigationCancel ||
              event instanceof NavigationError,
          ),
          take(1),
          takeUntilDestroyed(),
        )
        .subscribe(() => {
          this.splashService.completeBoot();
        });
    }
  }
}
