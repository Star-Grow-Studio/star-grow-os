import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
  effect,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IconComponent } from '@shared/components/icon/icon.component';
import { BadgeComponent } from '@shared/components/badge/badge.component';
import type { RequestItem, RequestStatus } from '../../models/request.model';
import { REQUEST_STATUS_MAP } from '../../models/request.model';
import { ButtonComponent } from '@shared/components/button/button.component';
import { trackChanges } from '@shared/utils/unsaved-changes';

@Component({
  selector: 'sg-request-status-modal',
  standalone: true,
  imports: [ButtonComponent, CommonModule, FormsModule, IconComponent, BadgeComponent],
  templateUrl: './request-status-modal.component.html',
  styleUrl: './request-status-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RequestStatusModalComponent {
  readonly isOpen = input<boolean>(false);
  readonly request = input<RequestItem | null>(null);
  readonly targetStatus = input<RequestStatus>('IN_PROGRESS');

  readonly confirmed = output<{
    newStatus: RequestStatus;
    rejectionReason?: string;
    resolutionNote?: string;
    comment?: string;
  }>();

  readonly cancelled = output<void>();

  readonly noteText = signal('');
  readonly errorMessage = signal('');

  readonly targetMeta = computed(() => {
    return REQUEST_STATUS_MAP[this.targetStatus()];
  });

  readonly isRejection = computed(() => this.targetStatus() === 'REJECTED');
  readonly isResolution = computed(() => this.targetStatus() === 'RESOLVED');

  private readonly changes = trackChanges(() => this.noteText(), () => this.isOpen());

  constructor() {
    effect(() => {
      if (this.isOpen()) this.changes.start();
    });
  }

  onConfirm(): void {
    const text = this.noteText().trim();

    if (this.isRejection() && !text) {
      this.errorMessage.set('El motivo de rechazo es obligatorio para desestimar formalmente la solicitud.');
      return;
    }

    if (this.isResolution() && !text) {
      this.errorMessage.set('Debes registrar una breve descripción de la solución o trabajos realizados.');
      return;
    }

    this.errorMessage.set('');
    this.confirmed.emit({
      newStatus: this.targetStatus(),
      rejectionReason: this.isRejection() ? text : undefined,
      resolutionNote: this.isResolution() ? text : undefined,
      comment: !this.isRejection() && !this.isResolution() ? text : undefined,
    });

    this.noteText.set('');
  }

  onCancel(): void {
    this.changes.leave(() => {
      this.noteText.set('');
      this.errorMessage.set('');
      this.cancelled.emit();
    });
  }
}
