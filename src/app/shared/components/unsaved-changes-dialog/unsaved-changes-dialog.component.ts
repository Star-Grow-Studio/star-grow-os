import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { UnsavedChangesService } from '../../utils/unsaved-changes';
import { ConfirmDialogComponent } from '../confirm-dialog/confirm-dialog.component';

/** Aviso de cambios sin guardar. Hay uno solo, en la raíz de la aplicación. */
@Component({
  selector: 'sg-unsaved-changes-dialog',
  imports: [ConfirmDialogComponent],
  template: `
    <sg-confirm-dialog
      [isOpen]="changes.asking()"
      title="¿Está seguro de que desea salir sin guardar los cambios?"
      message="Se perderá lo que ha diligenciado."
      confirmLabel="Salir sin guardar"
      cancelLabel="Seguir editando"
      tone="warning"
      (cancelled)="changes.answer(false)"
      (confirmed)="changes.answer(true)"
    />
  `,
  host: { '(window:beforeunload)': 'onUnload($event)' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UnsavedChangesDialogComponent {
  protected readonly changes = inject(UnsavedChangesService);

  /** Recargar o cerrar la pestaña: solo el navegador puede preguntar, con su propio texto. */
  protected onUnload(event: BeforeUnloadEvent): void {
    if (this.changes.dirty()) event.preventDefault();
  }
}
