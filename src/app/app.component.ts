import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { LoadingService } from '@core/loading/services/loading.service';
import { LoadingOverlayComponent } from '@shared/components/loading-overlay/loading-overlay.component';
import { NotificationHostComponent } from '@shared/components/notification-host/notification-host.component';

/**
 * Componente raíz de Star Grow OS.
 *
 * Compone la infraestructura transversal visible (indicador global de carga y
 * notificaciones) y cede el resto a los layouts del router. No contiene lógica
 * de negocio ni estado propio.
 */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, LoadingOverlayComponent, NotificationHostComponent],
  template: `
    <sg-loading-overlay [visible]="loading()" />
    <sg-notification-host />
    <router-outlet />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent {
  private readonly loadingService = inject(LoadingService);

  protected readonly loading = this.loadingService.loading;
}

