import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';

import { ButtonComponent } from '@shared/components/button/button.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import { trackChanges } from '@shared/utils/unsaved-changes';

/**
 * Pide la observación obligatoria del cierre: el colaborador elige un comentario
 * rápido (configurado por el superadmin) o escribe el suyo. Comparte el estilo
 * de la cancelación y la reapertura.
 */
@Component({
  selector: 'sg-complete-modal',
  standalone: true,
  imports: [ButtonComponent, IconComponent],
  templateUrl: './complete-modal.component.html',
  styleUrls: ['../reopen-modal/reopen-modal.component.scss', './complete-modal.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompleteModalComponent {
  /** Atajos que la empresa configuró para este cierre. */
  readonly quickComments = input<readonly string[]>([]);
  readonly closeModal = output<void>();
  /** Emite la observación escrita; el padre cierra el modal solo si el cierre sale bien. */
  readonly confirmed = output<string>();

  protected readonly comment = signal('');
  protected readonly errorMessage = signal<string | null>(null);

  private readonly changes = trackChanges(() => this.comment());

  constructor() {
    this.changes.start();
  }

  protected close(): void {
    this.changes.leave(() => this.closeModal.emit());
  }

  protected pick(text: string): void {
    this.comment.set(text);
    this.errorMessage.set(null);
  }

  protected onCommentInput(value: string): void {
    this.comment.set(value);
    this.errorMessage.set(null);
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    const comment = this.comment().trim();
    if (!comment) {
      this.errorMessage.set('La observación es obligatoria para finalizar.');
      return;
    }
    this.confirmed.emit(comment);
  }
}
