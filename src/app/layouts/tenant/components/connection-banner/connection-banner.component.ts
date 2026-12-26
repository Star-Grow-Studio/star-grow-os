import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { ConnectionService } from '@core/offline/connection.service';
import { Outbox } from '@core/offline/outbox.service';
import { DateFormatService } from '@core/preferences/date-format.service';
import { IconComponent } from '@shared/components/icon/icon.component';

/** Dice cuándo falta la conexión, de qué momento son los datos que se ven y qué queda por enviar. */
@Component({
  selector: 'sg-connection-banner',
  imports: [IconComponent, RouterLink],
  template: `
    @if (connection.offline()) {
      <p class="banner" role="status">
        <sg-icon name="wifi-off" [size]="16" />
        <span>Sin conexión{{ savedAt() ? ' · datos de ' + savedAt() : '' }}{{ waiting() ? ' · ' + waiting() + ' por enviar' : '' }}</span>
      </p>
    } @else if (outbox.sending()) {
      <p class="banner banner--back" role="status">
        <sg-icon name="refresh" [size]="16" />
        <span>Enviando lo que hiciste sin conexión…</span>
      </p>
    } @else if (outbox.failed()[0]; as rejected) {
      <p class="banner" role="alert">
        <sg-icon name="alert-circle" [size]="16" />
        <span>{{ rejected.label }}: no se pudo enviar</span>
        <a class="banner__action" [routerLink]="rejected.kind === 'create' ? '/app/assignments' : ['/app/assignments', rejected.scope]">Revisar</a>
      </p>
    } @else if (waiting()) {
      <p class="banner" role="status">
        <sg-icon name="refresh" [size]="16" />
        <span>{{ waiting() }} por enviar · se reintentará en un momento</span>
      </p>
    } @else if (savedAt()) {
      <p class="banner banner--back" role="status">
        <sg-icon name="check-circle" [size]="16" />
        <span>Volvió la conexión</span>
        <button type="button" class="banner__action" (click)="reload()">Actualizar</button>
      </p>
    }
  `,
  styles: `
    .banner {
      display: flex;
      gap: var(--space-2);
      align-items: center;
      justify-content: center;
      margin: 0;
      padding: var(--space-2) var(--space-4);
      background: color-mix(in srgb, var(--color-warning) 16%, var(--color-surface));
      color: var(--color-text);
      font-size: 0.8125rem;
      font-weight: 600;

      sg-icon {
        flex-shrink: 0;
        color: var(--color-warning);
      }
    }

    .banner--back {
      background: color-mix(in srgb, var(--color-success) 16%, var(--color-surface));

      sg-icon {
        color: var(--color-success);
      }
    }

    .banner__action {
      padding: 0 var(--space-1);
      border: 0;
      background: none;
      color: inherit;
      font: inherit;
      text-decoration: underline;
      cursor: pointer;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConnectionBannerComponent {
  protected readonly connection = inject(ConnectionService);
  protected readonly outbox = inject(Outbox);
  private readonly dates = inject(DateFormatService);
  private readonly document = inject(DOCUMENT);

  /** «las 14:05» si es de hoy; «25/12/2026, 14:05» si no. */
  protected readonly savedAt = computed(() => {
    const oldest = this.connection.oldestCopy();
    if (oldest === null) return null;
    const saved = new Date(oldest);
    const day = this.dates.date(saved);
    const time = this.dates.time(saved);
    return day === this.dates.date(new Date()) ? `las ${time}` : `${day}, ${time}`;
  });

  protected readonly waiting = computed(() => {
    const count = this.outbox.waiting().length;
    return count ? `${count} ${count === 1 ? 'cambio' : 'cambios'}` : '';
  });

  protected reload(): void {
    this.document.defaultView?.location.reload();
  }
}
