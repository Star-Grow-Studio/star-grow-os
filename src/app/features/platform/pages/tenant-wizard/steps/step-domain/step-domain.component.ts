import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';

import { ButtonComponent } from '@shared/components/button/button.component';
import { CardComponent } from '@shared/components/card/card.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import { NotificationService } from '@core/notifications/services/notification.service';
import { TextFieldComponent } from '@shared/components/text-field/text-field.component';

import { PLATFORM_DOMAIN } from '../../../../models/tenant-summary.model';
import { TenantWizardService } from '../../../../services/tenant-wizard.service';

/**
 * Paso 6 · Dominio.
 *
 * La dirección pública se comprueba en vivo y se puede ajustar si el slug
 * interno ya está ocupado como subdominio.
 */
@Component({
  selector: 'sg-tenant-step-domain',
  imports: [ButtonComponent, CardComponent, IconComponent, ReactiveFormsModule, TextFieldComponent],
  templateUrl: './step-domain.component.html',
  styleUrl: './step-domain.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TenantStepDomainComponent {
  private readonly notifications = inject(NotificationService);

  protected readonly wizard = inject(TenantWizardService);
  protected readonly domainSuffix = PLATFORM_DOMAIN;
  protected readonly suggestion = computed(() => this.wizard.subdomainSuggestion());
  protected readonly accessUrl = this.wizard.accessUrl;

  protected applySuggestion(): void {
    this.wizard.applySubdomainSuggestion();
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
}
