import {
  ChangeDetectionStrategy,
  Component,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '@shared/components/icon/icon.component';
import type { ReopenAssignmentDto } from '../../models/assignment.model';
import { DateFieldComponent } from '@shared/components/date-field/date-field.component';
import { ButtonComponent } from '@shared/components/button/button.component';
import { NumberFieldComponent } from '@shared/components/number-field/number-field.component';

@Component({
  selector: 'sg-reopen-modal',
  standalone: true,
  imports: [NumberFieldComponent, ButtonComponent, DateFieldComponent, CommonModule, FormsModule, IconComponent],
  templateUrl: './reopen-modal.component.html',
  styleUrl: './reopen-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReopenModalComponent {
  readonly isOpen = input<boolean>(false);
  readonly assignmentId = input.required<string>();
  readonly assignmentCode = input<string>('A-000');
  readonly assignmentTitle = input<string>('');

  readonly closeModal = output<void>();
  readonly reopened = output<ReopenAssignmentDto>();

  protected readonly reason = signal<string>('');
  protected readonly newDueDateIso = signal<string>('');
  protected readonly newEstimatedMinutes = signal<number>(120);
  protected readonly errorMessage = signal<string | null>(null);

  // Presets rápidos de minutos estimados
  readonly minutePresets: readonly number[] = [30, 60, 90, 120, 180, 240];

  constructor() {
    effect(() => {
      if (this.isOpen()) {
        this.reason.set('');
        // Nueva fecha sugerida: 5 días hacia adelante
        const futureDate = new Date();
        futureDate.setDate(futureDate.getDate() + 5);
        this.newDueDateIso.set(futureDate.toISOString().split('T')[0]);
        this.newEstimatedMinutes.set(120);
        this.errorMessage.set(null);
      }
    });
  }

  setPresetMinutes(minutes: number): void {
    this.newEstimatedMinutes.set(minutes);
  }

  onSubmit(): void {
    const rawReason = this.reason().trim();
    if (!rawReason) {
      this.errorMessage.set('El motivo de la reapertura es obligatorio para auditoría.');
      return;
    }

    if (!this.newDueDateIso()) {
      this.errorMessage.set('Debes definir una nueva fecha límite de entrega.');
      return;
    }

    const dto: ReopenAssignmentDto = {
      assignmentId: this.assignmentId(),
      reason: rawReason,
      newDueDateIso: this.newDueDateIso(),
      newEstimatedMinutes: this.newEstimatedMinutes() || 120,
    };

    this.reopened.emit(dto);
    this.closeModal.emit();
  }

  onClose(): void {
    this.closeModal.emit();
  }
}
