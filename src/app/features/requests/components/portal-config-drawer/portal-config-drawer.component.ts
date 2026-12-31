import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';

import { IconComponent } from '@shared/components/icon/icon.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import { RequestsService } from '../../services/requests.service';
import type { PortalCategoryConfig, ProjectPortalConfig } from '../../models/request.model';
import { NotificationService } from '@core/notifications/services/notification.service';
import { ButtonComponent } from '@shared/components/button/button.component';

@Component({
  selector: 'sg-portal-config-drawer',
  standalone: true,
  imports: [ButtonComponent, CommonModule, IconComponent, SelectComponent],
  templateUrl: './portal-config-drawer.component.html',
  styleUrl: './portal-config-drawer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PortalConfigDrawerComponent {
  private readonly requestsService = inject(RequestsService);
  private readonly notifications = inject(NotificationService);

  readonly isOpen = input<boolean>(false);
  readonly projectId = input<string>('');
  readonly closed = output<void>();

  readonly internalProjectId = signal<string>('');
  readonly copied = signal(false);

  constructor() {
    effect(() => {
      const incoming = this.projectId();
      if (incoming) {
        this.internalProjectId.set(incoming);
      }
    });
  }

  readonly projectOptions = computed<readonly SelectOption[]>(() => {
    const configs = this.requestsService.portalConfigs().filter((c) => c.configurable !== false);
    return configs.map((c) => ({
      value: c.projectId,
      label: c.projectName,
    }));
  });

  readonly config = computed<ProjectPortalConfig | null>(() => {
    return this.requestsService.getPortalConfig(this.internalProjectId());
  });

  readonly publicUrl = computed<string>(() => {
    const cfg = this.config();
    if (!cfg) return '';
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/solicitudes/${cfg.slug}`;
  });

  selectProject(projectId: string): void {
    this.internalProjectId.set(projectId);
  }

  getActiveCategoriesCount(cfg: ProjectPortalConfig): number {
    return cfg.categories.filter((c) => c.isEnabled).length;
  }

  onClose(): void {
    this.closed.emit();
  }

  togglePortalEnabled(): void {
    const cfg = this.config();
    if (!cfg) return;

    const nextState = !cfg.isEnabled;
    this.requestsService.updatePortalConfig(cfg.projectId, { isEnabled: nextState });
  }

  toggleReceptionEnabled(): void {
    const cfg = this.config();
    if (!cfg) return;

    const nextState = cfg.isReceptionEnabled === false ? true : false;
    this.requestsService.updatePortalConfig(cfg.projectId, { isReceptionEnabled: nextState });
  }

  toggleCategory(cat: PortalCategoryConfig): void {
    const cfg = this.config();
    if (!cfg) return;

    const updatedCategories = cfg.categories.map((c) =>
      c.id === cat.id ? { ...c, isEnabled: !c.isEnabled } : c
    );

    this.requestsService.updatePortalConfig(cfg.projectId, { categories: updatedCategories });
  }

  copyLink(): void {
    const url = this.publicUrl();
    if (!url) return;

    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(url).then(() => {
        this.copied.set(true);
        this.notifications.success('Enlace público copiado al portapapeles.');
        setTimeout(() => this.copied.set(false), 2000);
      });
    }
  }
}
