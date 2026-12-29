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

import { SplashService } from '@core/loading/services/splash.service';
import { NotificationHostComponent } from '@shared/components/notification-host/notification-host.component';
import { UnsavedChangesDialogComponent } from '@shared/components/unsaved-changes-dialog/unsaved-changes-dialog.component';
import { SplashScreenComponent } from '@shared/components/splash-screen/splash-screen.component';

/**
 * Componente raíz de Star Grow OS.
 *
 * Compone la infraestructura transversal visible (splash screen de arranque y
 * cierre de sesión, y notificaciones) y cede el resto a los layouts del router.
 *
 * No hay indicador global de carga: cada pantalla muestra su propio esqueleto.
 */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, NotificationHostComponent, SplashScreenComponent, UnsavedChangesDialogComponent],
  template: `
    <sg-splash-screen
      [visible]="splashVisible()"
      [message]="splashMessage()"
      [subtitle]="splashSubtitle()"
      [company]="splashCompany()"
    />
    <sg-notification-host />
    <sg-unsaved-changes-dialog />
    <router-outlet />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent {
  private readonly splashService = inject(SplashService);
  private readonly router = inject(Router);

  protected readonly splashVisible = this.splashService.visible;
  protected readonly splashMessage = this.splashService.message;
  protected readonly splashSubtitle = this.splashService.subtitle;
  protected readonly splashCompany = this.splashService.company;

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
