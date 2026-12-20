import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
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
import { TextFieldComponent } from '@shared/components/text-field/text-field.component';
import { APP_URLS } from '@shared/constants/route-paths';

import {
  TENANT_FEATURE_CATALOG,
  type TenantFeatureDefinition,
} from '../../models/tenant-feature-catalog.model';
import { planById, type TenantPlan } from '../../models/tenant-plan.model';
import { statusPresentation, type TenantStatusPresentation } from '../../models/tenant-status.presentation';
import type { TenantSummary } from '../../models/tenant-summary.model';
import { tenantUrl } from '../../models/tenant-wizard.model';
import { TenantsApi, type TenantStatusAction } from '../../services/tenants-api';
import { TenantBrandPreviewComponent } from '../tenant-wizard/components/tenant-brand-preview/tenant-brand-preview.component';

/** Métrica de consumo con su techo. */
interface UsageMetric {
  readonly label: string;
  readonly value: string;
  readonly hint: string;
  readonly icon: IconName;
  readonly tone: StatTone;
}

/** Acciones críticas que exigen confirmación explícita del administrador. */
type CriticalStatusAction = 'suspend' | 'cancel';

interface CriticalConfirmCopy {
  readonly action: CriticalStatusAction;
  readonly title: string;
  readonly descriptionPrefix: string;
  readonly descriptionSuffix: string;
  readonly placeholder: string;
  readonly confirmLabel: string;
  readonly icon: IconName;
}

const CRITICAL_CONFIRM_COPY: Readonly<Record<CriticalStatusAction, CriticalConfirmCopy>> = {
  suspend: {
    action: 'suspend',
    title: 'Suspender empresa',
    descriptionPrefix: 'Al suspender ',
    descriptionSuffix:
      ', se bloqueará temporalmente el acceso de todos sus usuarios hasta que vuelvas a reactivarla.',
    placeholder: 'Ej. Revisión administrativa o pausa operativa',
    confirmLabel: 'Confirmar y suspender',
    icon: 'alert',
  },
  cancel: {
    action: 'cancel',
    title: 'Archivar empresa',
    descriptionPrefix: 'Al archivar ',
    descriptionSuffix:
      ', sus usuarios perderán acceso temporalmente y la configuración quedará bloqueada hasta que decidas desarchivarla.',
    placeholder: 'Ej. Pausa de contrato o solicitud del cliente',
    confirmLabel: 'Confirmar y archivar',
    icon: 'lock',
  },
};

const STATUS_REASON_MAX_LENGTH = 240;
/** Límites del DTO `QuickCommentsDto` del backend. */
const QUICK_COMMENT_MAX_LENGTH = 140;
const QUICK_COMMENTS_MAX = 20;

/**
 * Ficha de una empresa.
 *
 * Vista de resumen: identidad, estado, plan, consumo, ciclo de vida y módulos
 * activos, con acceso directo a la edición (mismo asistente, precargado).
 */
@Component({
  selector: 'sg-tenant-detail-page',
  imports: [
    BadgeComponent,
    BrandLogoComponent,
    ButtonComponent,
    CardComponent,
    IconComponent,
    ReactiveFormsModule,
    RouterLink,
    StatCardComponent,
    TenantBrandPreviewComponent,
    TextFieldComponent,
  ],
  templateUrl: './tenant-detail.page.html',
  styleUrl: './tenant-detail.page.scss',
  host: {
    '(document:keydown.escape)': 'closeConfirmModal()',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TenantDetailPage {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(TenantsApi);
  private readonly notifications = inject(NotificationService);

  protected readonly tenant = signal<TenantSummary | null>(null);
  protected readonly loading = signal(true);
  protected readonly changingStatus = signal(false);
  protected readonly pendingAction = signal<TenantStatusAction | null>(null);
  protected readonly confirmAction = signal<CriticalStatusAction | null>(null);
  protected readonly statusReasonControl = new FormControl('', { nonNullable: true });
  protected readonly statusReasonMaxLength = STATUS_REASON_MAX_LENGTH;
  protected readonly tenantsUrl = APP_URLS.platform.tenants;
  protected readonly quickCommentMaxLength = QUICK_COMMENT_MAX_LENGTH;
  protected readonly newCommentControl = new FormControl('', { nonNullable: true });
  protected readonly quickComments = signal<readonly string[]>([]);
  protected readonly savedQuickComments = signal<readonly string[]>([]);
  protected readonly savingComments = signal(false);

  protected readonly confirmModal = computed<CriticalConfirmCopy | null>(() => {
    const action = this.confirmAction();

    return action ? CRITICAL_CONFIRM_COPY[action] : null;
  });

  protected readonly commentsDirty = computed(
    () => JSON.stringify(this.quickComments()) !== JSON.stringify(this.savedQuickComments()),
  );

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
  protected readonly canSuspend = computed(() => this.tenant()?.status === 'active');
  protected readonly canReactivate = computed(() => this.tenant()?.status === 'suspended');
  protected readonly canArchive = computed(() => {
    const currentStatus = this.tenant()?.status;
    return currentStatus === 'active' || currentStatus === 'suspended';
  });
  protected readonly canUnarchive = computed(() => this.tenant()?.status === 'archived');
  protected readonly canEdit = computed(() => this.tenant()?.status !== 'archived');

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

  protected openConfirmModal(action: CriticalStatusAction): void {
    if (this.changingStatus()) {
      return;
    }

    this.statusReasonControl.setValue('');
    this.confirmAction.set(action);
  }

  protected closeConfirmModal(): void {
    if (this.changingStatus() || !this.confirmAction()) {
      return;
    }

    this.confirmAction.set(null);
  }

  protected async confirmCriticalAction(): Promise<void> {
    const action = this.confirmAction();
    if (!action) {
      return;
    }

    const reason = this.statusReasonControl.value.trim() || undefined;
    await this.runStatusAction(action, reason);
  }

  protected async runStatusAction(action: TenantStatusAction, reason?: string): Promise<void> {
    const current = this.tenant();
    if (!current || this.changingStatus()) {
      return;
    }

    this.changingStatus.set(true);
    this.pendingAction.set(action);

    try {
      const updated = await firstValueFrom(this.api.changeStatus(current.slug, action, reason));
      this.tenant.set(updated);

      if (action === 'cancel' || action === 'suspend') {
        this.confirmAction.set(null);
        this.statusReasonControl.setValue('');
      }

      const message =
        action === 'suspend'
          ? 'Empresa suspendida.'
          : action === 'reactivate'
            ? 'Empresa reactivada.'
            : action === 'unarchive'
              ? 'Empresa desarchivada.'
              : 'Empresa archivada.';
      this.notifications.success(message);
    } catch {
      // El interceptor de errores ya notifica al usuario.
    } finally {
      this.changingStatus.set(false);
      this.pendingAction.set(null);
    }
  }

  protected addQuickComment(): void {
    const value = this.newCommentControl.value.trim();
    const current = this.quickComments();

    if (!value || current.includes(value)) {
      return;
    }

    if (current.length >= QUICK_COMMENTS_MAX) {
      this.notifications.warning(`Máximo ${QUICK_COMMENTS_MAX} comentarios rápidos.`);
      return;
    }

    this.quickComments.set([...current, value]);
    this.newCommentControl.setValue('');
  }

  protected removeQuickComment(comment: string): void {
    this.quickComments.set(this.quickComments().filter((item) => item !== comment));
  }

  protected async saveQuickComments(): Promise<void> {
    const slug = this.tenant()?.slug;

    if (!slug || !this.commentsDirty() || this.savingComments()) {
      return;
    }

    this.savingComments.set(true);

    try {
      const comments = await firstValueFrom(
        this.api.updateQuickComments(slug, this.quickComments()),
      );

      this.quickComments.set(comments);
      this.savedQuickComments.set(comments);
      this.notifications.success('Comentarios rápidos guardados.');
    } catch {
      // El interceptor de errores ya notifica al usuario.
    } finally {
      this.savingComments.set(false);
    }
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

      try {
        const comments = await firstValueFrom(this.api.getQuickComments(slug));
        this.quickComments.set(comments);
        this.savedQuickComments.set(comments);
      } catch {
        // El interceptor de errores ya informa al usuario; se sigue sin atajos.
      }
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
