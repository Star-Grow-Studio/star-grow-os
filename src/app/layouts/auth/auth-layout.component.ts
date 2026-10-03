import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { AppConfigService } from '@core/config/services/app-config.service';
import { TenantService } from '@core/tenant/services/tenant.service';
import { BrandLogoComponent } from '@shared/components/brand-logo/brand-logo.component';

/**
 * Layout de las vistas públicas de autenticación (`/auth`).
 *
 * Muestra la marca del tenant cuando se ha podido resolver desde el host, y la
 * marca de la plataforma en caso contrario: el login también es multi-tenant.
 */
@Component({
  selector: 'sg-auth-layout',
  imports: [RouterOutlet, BrandLogoComponent],
  templateUrl: './auth-layout.component.html',
  styleUrl: './auth-layout.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthLayoutComponent {
  private readonly tenantService = inject(TenantService);
  private readonly config = inject(AppConfigService);

  protected readonly appName = this.config.appName;
  protected readonly version = computed(() => `v${this.config.value.version}`);
  protected readonly brandName = computed(
    () => this.tenantService.tenant()?.name ?? this.config.appName,
  );
  protected readonly logoUrl = computed(() => this.tenantService.branding()?.logoUrl);
}
