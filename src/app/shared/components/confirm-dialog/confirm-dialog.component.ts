import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  effect,
  input,
  output,
  viewChild,
} from '@angular/core';

import { IconComponent } from '../icon/icon.component';

export type ConfirmTone = 'danger' | 'warning';

/**
 * Confirmación para acciones críticas (borrar, archivar, descartar). Toda acción que
 * destruya o cambie datos de forma difícil de revertir debe pasar por aquí antes de ejecutarse.
 *
 * - El foco inicia en "Cancelar": una pulsación accidental de Enter no destruye nada.
 * - Esc y el fondo cancelan; mientras `busy` está activo no se puede cerrar.
 * - Dice qué se afectará (`subject`) y qué consecuencia tiene (`message`).
 */
@Component({
  selector: 'sg-confirm-dialog',
  standalone: true,
  imports: [IconComponent],
  templateUrl: './confirm-dialog.component.html',
  styleUrl: './confirm-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmDialogComponent {
  readonly isOpen = input<boolean>(false);
  readonly title = input.required<string>();
  /** Lo que se verá afectado (nombre del elemento); se resalta. */
  readonly subject = input<string>('');
  /** Consecuencia de la acción, en lenguaje claro. */
  readonly message = input<string>('');
  readonly confirmLabel = input<string>('Eliminar');
  readonly busyLabel = input<string>('Procesando…');
  readonly cancelLabel = input<string>('Cancelar');
  readonly tone = input<ConfirmTone>('danger');
  /** Bloquea los botones mientras la operación está en curso. */
  readonly busy = input<boolean>(false);

  readonly cancelled = output<void>();
  readonly confirmed = output<void>();

  private readonly cancelButton = viewChild<ElementRef<HTMLButtonElement>>('cancelButton');

  constructor() {
    effect(() => {
      if (this.isOpen()) queueMicrotask(() => this.cancelButton()?.nativeElement.focus());
    });
  }

  /** Esc cierra solo este diálogo, sin que lo reciba una vista que haya debajo (p. ej. un visor). */
  @HostListener('document:keydown.escape', ['$event'])
  protected onEscape(event: Event): void {
    if (!this.isOpen()) return;
    event.stopImmediatePropagation();
    this.cancel();
  }

  protected cancel(): void {
    if (!this.busy()) this.cancelled.emit();
  }

  protected confirm(): void {
    if (!this.busy()) this.confirmed.emit();
  }
}
