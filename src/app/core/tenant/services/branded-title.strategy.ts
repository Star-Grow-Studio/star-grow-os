import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { TitleStrategy, type RouterStateSnapshot } from '@angular/router';

import { AppConfigService } from '@core/config/services/app-config.service';
import { TenantService } from '@core/tenant/services/tenant.service';

/**
 * Estrategia de título del documento con marca del tenant.
 *
 * Compone el título como: `<título de ruta> · <tenant> · <plataforma>`,
 * de modo que la pestaña refleje el tenant activo sin código por tenant.
 */
@Injectable()
export class BrandedTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly tenant = inject(TenantService);
  private readonly config = inject(AppConfigService);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const parts = [
      this.buildTitle(snapshot),
      this.tenant.tenant()?.name,
      this.config.appName,
    ].filter((part): part is string => typeof part === 'string' && part.length > 0);

    this.title.setTitle(parts.join(' · '));
  }
}
