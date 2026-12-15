import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';


import type { AreaItem } from '../../models/area.model';
import type { ProjectPhoto } from '../../models/project.model';
import { ButtonComponent } from '@shared/components/button/button.component';

interface Destination {
  /** `''` = sin área. */
  readonly id: string;
  readonly name: string;
  readonly path: string;
  readonly isSubarea: boolean;
}

/** Elige el destino de una o varias fotos. Se crea al abrir y se destruye al cerrar. */
@Component({
  selector: 'sg-photo-move-modal',
  standalone: true,
  imports: [ButtonComponent, ],
  templateUrl: './photo-move-modal.component.html',
  styleUrl: './photo-move-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'cancel()' },
})
export class PhotoMoveModalComponent {
  readonly photos = input.required<readonly ProjectPhoto[]>();
  readonly areas = input.required<readonly AreaItem[]>();
  readonly busy = input(false);

  readonly closeModal = output<void>();
  /** `null` = dejar sin área. */
  readonly confirmMove = output<string | null>();

  protected readonly choice = signal<string | null>(null);

  protected readonly destinations = computed<readonly Destination[]>(() => [
    ...this.areas().flatMap((area) => [
      { id: area.id, name: area.name, path: area.name, isSubarea: false },
      ...area.subareas.map((sub) => ({
        id: sub.id,
        name: sub.name,
        path: `${area.name} › ${sub.name}`,
        isSubarea: true,
      })),
    ]),
    { id: '', name: 'Fotos generales', path: 'Fotos generales', isSubarea: false },
  ]);

  protected readonly target = computed(() =>
    this.destinations().find((d) => d.id === this.choice()),
  );

  protected readonly subject = computed(() => {
    const photos = this.photos();
    return photos.length === 1 ? (photos[0].fileName ?? photos[0].code) : `${photos.length} fotos`;
  });

  /** Ubicación en la que ya están todas las fotos elegidas. */
  protected isCurrent(id: string): boolean {
    return this.photos().every((p) => (p.areaId ?? '') === id);
  }

  protected cancel(): void {
    if (!this.busy()) this.closeModal.emit();
  }

  protected confirm(): void {
    const target = this.target();
    if (target && !this.busy()) this.confirmMove.emit(target.id || null);
  }
}
