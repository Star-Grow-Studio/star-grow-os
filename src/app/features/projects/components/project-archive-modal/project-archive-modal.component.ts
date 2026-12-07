import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { IconComponent } from '@shared/components/icon/icon.component';

/**
 * Confirmación para archivar un proyecto. Archivar no borra datos: el proyecto deja de
 * listarse y conserva su historial. Comparte el aspecto del modal de eliminación de áreas.
 */
@Component({
  selector: 'sg-project-archive-modal',
  standalone: true,
  imports: [IconComponent],
  templateUrl: './project-archive-modal.component.html',
  styleUrl: '../area-delete-modal/area-delete-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectArchiveModalComponent {
  readonly isOpen = input<boolean>(false);
  readonly projectName = input<string>('');
  /** Bloquea los botones mientras la petición está en curso. */
  readonly isBusy = input<boolean>(false);

  readonly closeModal = output<void>();
  readonly confirmArchive = output<void>();

  protected onClose(): void {
    if (!this.isBusy()) this.closeModal.emit();
  }

  protected onConfirm(): void {
    if (!this.isBusy()) this.confirmArchive.emit();
  }
}
