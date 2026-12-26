import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { Outbox, type OutboxItem } from '@core/offline/outbox.service';
import { DateFormatService } from '@core/preferences/date-format.service';
import { BadgeComponent } from '@shared/components/badge/badge.component';
import { ButtonComponent } from '@shared/components/button/button.component';
import { ConfirmDialogComponent } from '@shared/components/confirm-dialog/confirm-dialog.component';

/** Asignaciones creadas sin conexión que el servidor todavía no tiene. */
@Component({
  selector: 'sg-pending-assignments',
  imports: [BadgeComponent, ButtonComponent, ConfirmDialogComponent],
  template: `
    @if (items().length) {
      <section class="pending" aria-labelledby="pending-title">
        <h2 id="pending-title" class="pending__heading">Creadas sin conexión</h2>
        <ul class="pending__list">
          @for (item of items(); track item.id) {
            <li class="pending__item">
              <div class="pending__text">
                <strong class="pending__title">{{ item.body['title'] }}</strong>
                <span class="pending__meta">
                  {{ item.note?.['project'] }} · {{ item.note?.['assignee'] }} · Vence {{ item.body['dueDate'] }}
                </span>
                @if (item.error) {
                  <span class="pending__error" role="alert">{{ item.error }}</span>
                } @else {
                  <span class="pending__meta">Creada el {{ createdAt(item) }}</span>
                }
              </div>
              <sg-badge [variant]="item.error ? 'danger' : 'warning'">
                {{ item.error ? 'No se pudo enviar' : 'Por enviar' }}
              </sg-badge>
              <div class="pending__actions">
                @if (!outbox.sending()) {
                  <sg-button variant="ghost" size="sm" (click)="discarding.set(item)">Descartar</sg-button>
                }
                @if (item.error) {
                  <sg-button size="sm" iconStart="refresh" (click)="outbox.retry(item)">Reintentar</sg-button>
                }
              </div>
            </li>
          }
        </ul>
      </section>
    }

    @if (discarding(); as item) {
      <sg-confirm-dialog
        [isOpen]="true"
        title="¿Descartar esta asignación?"
        [subject]="'' + item.body['title']"
        message="Solo existe en este dispositivo y no se podrá recuperar."
        confirmLabel="Descartar"
        (cancelled)="discarding.set(null)"
        (confirmed)="onDiscard(item)"
      />
    }
  `,
  styles: `
    .pending {
      padding: var(--space-4);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      background: var(--color-surface);
    }

    .pending__heading {
      margin: 0;
      color: var(--color-text-strong);
      font-size: var(--font-size-md);
      font-weight: 600;
    }

    .pending__list {
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .pending__item {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2) var(--space-3);
      align-items: center;
      padding-block: var(--space-3);

      &:not(:last-child) {
        border-block-end: 1px solid var(--color-border-soft);
      }

      &:last-child {
        padding-block-end: 0;
      }
    }

    .pending__text {
      display: flex;
      flex: 1 1 14rem;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
      overflow-wrap: anywhere;
    }

    .pending__title {
      color: var(--color-text-strong);
      font-size: var(--font-size-md);
      font-weight: 600;
    }

    .pending__meta {
      color: var(--color-text-muted);
      font-size: var(--font-size-xs);
    }

    .pending__error {
      color: var(--color-danger);
      font-size: var(--font-size-xs);
      font-weight: 600;
    }

    .pending__actions {
      display: flex;
      gap: var(--space-2);
      margin-inline-start: auto;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PendingAssignmentsComponent {
  protected readonly outbox = inject(Outbox);
  private readonly dates = inject(DateFormatService);

  protected readonly items = computed(() => this.outbox.items().filter((item) => item.kind === 'create' && !item.sent));
  protected readonly discarding = signal<OutboxItem | null>(null);

  protected createdAt(item: OutboxItem): string {
    const at = new Date(item.at);
    return `${this.dates.date(at)}, ${this.dates.time(at)}`;
  }

  protected onDiscard(item: OutboxItem): void {
    this.discarding.set(null);
    void this.outbox.discard(item);
  }
}
