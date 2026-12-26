import { Injectable, inject, signal } from '@angular/core';

import { TenantGateway } from '@core/tenant/services/tenant-gateway';
import { ThemeService } from '@core/theme/services/theme.service';

/**
 * Viste las páginas públicas con la marca de la empresa dueña del portal, que
 * puede no ser la de la sesión abierta en el navegador.
 */
@Injectable({ providedIn: 'root' })
export class PublicBrandService {
  private readonly gateway = inject(TenantGateway);
  private readonly theme = inject(ThemeService);

  private applied: string | null = null;
  private readonly nameState = signal('');
  private readonly logoState = signal<string | null>(null);

  readonly name = this.nameState.asReadonly();
  readonly logoUrl = this.logoState.asReadonly();

  apply(slug: string | undefined): void {
    if (!slug || slug === this.applied) return;
    this.applied = slug;
    this.gateway.loadConfig({ slug, host: null, source: 'default' }).subscribe({
      next: ({ tenant, branding }) => {
        this.nameState.set(tenant.name);
        this.logoState.set(branding.logoUrl ?? null);
        // Sin recordarla: no es la marca con la que trabaja quien usa este navegador.
        this.theme.applyBranding(branding, { remember: false });
      },
      // La marca es deseable, no imprescindible.
      error: () => (this.applied = null),
    });
  }
}
