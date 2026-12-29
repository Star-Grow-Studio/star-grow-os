import { ChangeDetectionStrategy, Component, output, signal } from '@angular/core';
import { IconComponent } from '@shared/components/icon/icon.component';
import { ButtonComponent } from '@shared/components/button/button.component';
import { trackChanges } from '@shared/utils/unsaved-changes';

/** Confirma la cancelación y pide el motivo. Comparte el estilo de la reapertura. */
@Component({
  selector: 'sg-cancel-modal',
  standalone: true,
  imports: [ButtonComponent, IconComponent],
  templateUrl: './cancel-modal.component.html',
  styleUrl: '../reopen-modal/reopen-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CancelModalComponent {
  readonly closeModal = output<void>();
  readonly confirmed = output<string>();

  protected readonly reason = signal('');
  protected readonly errorMessage = signal<string | null>(null);

  private readonly changes = trackChanges(() => this.reason());

  constructor() {
    this.changes.start();
  }

  protected close(): void {
    this.changes.leave(() => this.closeModal.emit());
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    const reason = this.reason().trim();
    if (reason.length < 2) {
      this.errorMessage.set('El motivo de la cancelación es obligatorio.');
      return;
    }
    this.confirmed.emit(reason);
    this.closeModal.emit();
  }
}
