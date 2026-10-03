import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { BrandLogoComponent } from '@shared/components/brand-logo/brand-logo.component';
import { BadgeComponent } from '@shared/components/badge/badge.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import { APP_URLS } from '@shared/constants/route-paths';

import { planById } from '../../../../models/tenant-plan.model';
import { statusPresentation } from '../../../../models/tenant-status.presentation';
import { tenantUrl } from '../../../../models/tenant-wizard.model';
import type { TenantSummary } from '../../../../models/tenant-summary.model';

const PERCENT_MAX = 100;

/**
 * Fila/card híbrida de empresa.
 *
 * Una sola estructura: en pantallas grandes se comporta como una fila de tabla
 * con columnas alineadas y en móvil se apila como card. Toda la superficie es
 * un enlace a la ficha (área táctil grande + foco visible).
 */
@Component({
  selector: 'sg-tenant-list-item',
  imports: [BadgeComponent, BrandLogoComponent, IconComponent, RouterLink],
  templateUrl: './tenant-list-item.component.html',
  styleUrl: './tenant-list-item.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TenantListItemComponent {
  readonly tenant = input.required<TenantSummary>();

  protected readonly status = computed(() => statusPresentation(this.tenant().status));
  protected readonly plan = computed(() => planById(this.tenant().plan));
  protected readonly detailUrl = computed(
    () => `${APP_URLS.platform.tenants}/${this.tenant().slug}`,
  );
  protected readonly createdLabel = computed(() => formatDate(this.tenant().createdAt));
  protected readonly usersUsage = computed(() =>
    utilization(this.tenant().usage.users, this.tenant().limits.users),
  );
  protected readonly projectsUsage = computed(() =>
    utilization(this.tenant().usage.projects, this.tenant().limits.projects),
  );
  protected readonly storageUsage = computed(() =>
    utilization(this.tenant().usage.storageGb, this.tenant().limits.storageGb),
  );
  protected readonly domainLabel = computed(() => tenantUrl(this.tenant().domain.subdomain));
}

/** Porcentaje de uso limitado a 0-100. */
function utilization(used: number, limit: number): number {
  if (limit <= 0) {
    return 0;
  }

  return Math.min(Math.round((used / limit) * PERCENT_MAX), PERCENT_MAX);
}

function formatDate(isoDate: string): string {
  const date = new Date(isoDate);

  if (Number.isNaN(date.getTime())) {
    return '—';
  }

  return new Intl.DateTimeFormat('es', { dateStyle: 'medium' }).format(date);
}
