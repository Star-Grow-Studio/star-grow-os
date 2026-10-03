import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { NotificationService } from '@core/notifications/services/notification.service';
import { BadgeComponent } from '@shared/components/badge/badge.component';
import { BrandLogoComponent } from '@shared/components/brand-logo/brand-logo.component';
import { ButtonComponent } from '@shared/components/button/button.component';
import { CardComponent } from '@shared/components/card/card.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import type { IconName } from '@shared/components/icon/icon-registry';
import { StatCardComponent, type StatTone } from '@shared/components/stat-card/stat-card.component';
import { APP_URLS } from '@shared/constants/route-paths';

import {
  TENANT_FEATURE_CATALOG,
  type TenantFeatureDefinition,
} from '../../models/tenant-feature-catalog.model';
import { planById, type TenantPlan } from '../../models/tenant-plan.model';
import { statusPresentation, type TenantStatusPresentation } from '../../models/tenant-status.presentation';
import type { TenantSummary } from '../../models/tenant-summary.model';
import { tenantUrl } from '../../models/tenant-wizard.model';
import { TenantsApi } from '../../services/tenants-api';
import { TenantBrandPreviewComponent } from '../tenant-wizard/components/tenant-brand-preview/tenant-brand-preview.component';

/** Métrica de consumo con su techo. */
interface UsageMetric {
  readonly label: string;
  readonly value: string;
  readonly hint: string;
  readonly icon: IconName;
  readonly tone: StatTone;
}

/**
 * Ficha de una empresa.
 *
 * Vista de resumen: identidad, estado, plan, consumo y módulos activos, con
 * acceso directo a la edición (mismo asistente, precargado).
 */
@Component({
  selector: 'sg-tenant-detail-page',
  imports: [
    BadgeComponent,
    BrandLogoComponent,
    ButtonComponent,
    CardComponent,
    IconComponent,
    RouterLink,
    StatCardComponent,
    TenantBrandPreviewComponent,
  ],
  templateUrl: './tenant-detail.page.html',
  styleUrl: './tenant-detail.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TenantDetailPage {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(TenantsApi);
  private readonly notifications = inject(NotificationService);

  protected readonly tenant = signal<TenantSummary | null>(null);
  protected readonly loading = signal(true);
  protected readonly tenantsUrl = APP_URLS.platform.tenants;

  protected readonly status = computed<TenantStatusPresentation | null>(() => {
    const tenant = this.tenant();

    return tenant ? statusPresentation(tenant.status) : null;
  });
  protected readonly plan = computed<TenantPlan | null>(() => {
    const tenant = this.tenant();

    return tenant ? planById(tenant.plan) : null;
  });
  protected readonly features = computed<readonly TenantFeatureDefinition[]>(() => {
    const tenant = this.tenant();

    return tenant
      ? TENANT_FEATURE_CATALOG.filter((definition) => tenant.features[definition.key])
      : [];
  });
  protected readonly accessUrl = computed(() => {
    const tenant = this.tenant();

    return tenant ? tenantUrl(tenant.domain.subdomain) : '';
  });
  protected readonly editUrl = computed(() => {
    const tenant = this.tenant();

    return tenant ? `${APP_URLS.platform.tenants}/${tenant.slug}/edit` : APP_URLS.platform.tenants;
  });
  protected readonly createdAt = computed(() => formatDate(this.tenant()?.createdAt));

  protected readonly metrics = computed<readonly UsageMetric[]>(() => {
    const tenant = this.tenant();

    if (!tenant) {
      return [];
    }

    return [
      {
        label: 'Usuarios',
        value: `${tenant.usage.users}`,
        hint: `de ${tenant.limits.users} disponibles`,
        icon: 'users',
        tone: 'primary',
      },
      {
        label: 'Proyectos',
        value: `${tenant.usage.projects}`,
        hint: `de ${tenant.limits.projects} disponibles`,
        icon: 'folder',
        tone: 'info',
      },
      {
        label: 'Almacenamiento',
        value: `${tenant.usage.storageGb} GB`,
        hint: `de ${tenant.limits.storageGb} GB`,
        icon: 'database',
        tone: 'neutral',
      },
    ];
  });

  constructor() {
    const slug = this.route.snapshot.paramMap.get('slug');

    if (slug) {
      void this.load(slug);
    }
  }

  protected copyUrl(): void {
    const url = this.accessUrl();
    const clipboard = navigator.clipboard;

    if (!clipboard) {
      this.notifications.warning('Tu navegador no permite copiar automáticamente.');

      return;
    }

    clipboard
      .writeText(url)
      .then(() => this.notifications.success('Dirección copiada al portapapeles.'))
      .catch(() => this.notifications.error('No pudimos copiar la dirección.'));
  }

  private async load(slug: string): Promise<void> {
    this.loading.set(true);

    try {
      const tenant = await firstValueFrom(this.api.get(slug));

      if (!tenant) {
        this.notifications.error('No encontramos esa empresa.');
        return;
      }

      this.tenant.set(tenant);
    } catch {
      // El interceptor de errores ya informa al usuario.
    } finally {
      this.loading.set(false);
    }
  }
}

function formatDate(isoDate: string | undefined): string {
  if (!isoDate) {
    return '—';
  }

  const date = new Date(isoDate);

  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat('es', { dateStyle: 'long' }).format(date);
}
