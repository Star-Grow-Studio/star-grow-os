import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '@shared/components/icon/icon.component';
import { BadgeComponent } from '@shared/components/badge/badge.component';
import type { EvidenceItem, RequestCorrectionsDto } from '../../models/evidence.model';

@Component({
  selector: 'sg-request-corrections-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent, BadgeComponent],
  templateUrl: './request-corrections-modal.component.html',
  styleUrl: './request-corrections-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RequestCorrectionsModalComponent {
  readonly isOpen = input<boolean>(false);
  readonly evidence = input<EvidenceItem | null>(null);

  readonly close = output<void>();
  readonly submitCorrections = output<RequestCorrectionsDto>();

  readonly reason = signal('');
  readonly deadline = signal('');
  readonly errorMessage = signal('');
  readonly isSubmitting = signal(false);

  onSubmit(): void {
    const r = this.reason().trim();
    if (!r) {
      this.errorMessage.set('Por favor indica detalladamente el motivo y las correcciones requeridas.');
      return;
    }

    const ev = this.evidence();
    if (!ev) return;

    this.isSubmitting.set(true);
    this.submitCorrections.emit({
      evidenceId: ev.id,
      reason: r,
      deadline: this.deadline().trim() || undefined,
    });

    this.resetForm();
    this.isSubmitting.set(false);
  }

  onClose(): void {
    this.resetForm();
    this.close.emit();
  }

  private resetForm(): void {
    this.reason.set('');
    this.deadline.set('');
    this.errorMessage.set('');
    this.isSubmitting.set(false);
  }
}
