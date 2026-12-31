import {
  ChangeDetectionStrategy,
  Component,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';

import { IconComponent } from '@shared/components/icon/icon.component';
import { toSmallDataUrl } from '@shared/utils/image.util';
import { trackChanges } from '@shared/utils/unsaved-changes';

import { dataUrlToBlob } from '../../utils/project-photo.util';

/** Suficiente para reconocer el lugar, y evita subir la foto original del teléfono. */
const IMAGE_MAX_SIDE = 1280;

export type AreaFormMode = 'create_area' | 'create_subarea' | 'edit_area' | 'edit_subarea';

export interface AreaFormPayload {
  readonly name: string;
  readonly description: string;
  /** `Blob` = imagen nueva; `null` = quitar la que tenía; `undefined` = sin cambios. */
  readonly image?: Blob | null;
}

@Component({
  selector: 'sg-area-form-drawer',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  templateUrl: './area-form-drawer.component.html',
  styleUrl: './area-form-drawer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AreaFormDrawerComponent {
  readonly isOpen = input<boolean>(false);
  readonly mode = input<AreaFormMode>('create_area');
  readonly projectName = input<string>('');
  readonly parentAreaName = input<string | undefined>();
  readonly initialData = input<
    { name: string; description?: string; imageUrl?: string | null } | undefined
  >();
  /** Guardando: bloquea el envío para no crear el área dos veces. */
  readonly saving = input(false);

  readonly closeDrawer = output<void>();
  readonly submitForm = output<AreaFormPayload>();

  protected readonly name = signal('');
  protected readonly description = signal('');
  protected readonly errorMessage = signal<string | null>(null);
  /** Imagen a la vista: la guardada o la recién elegida (data URL). */
  protected readonly imagePreview = signal<string | null>(null);
  protected readonly imageError = signal<string | null>(null);
  protected readonly readingImage = signal(false);
  /** Descarta la lectura de una imagen si el formulario se reinició mientras tanto. */
  private imageRequest = 0;

  private readonly changes = trackChanges(() => [this.name(), this.description(), this.imagePreview()], () => this.isOpen());

  constructor() {
    // Depende de `isOpen`: dos altas seguidas comparten `initialData` vacío y, sin esto,
    // el formulario conservaría lo escrito en la anterior.
    effect(() => {
      if (!this.isOpen()) return;
      const data = this.initialData();
      this.name.set(data?.name ?? '');
      this.description.set(data?.description ?? '');
      this.imagePreview.set(data?.imageUrl ?? null);
      this.imageError.set(null);
      this.readingImage.set(false);
      this.imageRequest += 1;
      this.errorMessage.set(null);
      this.changes.start();
    });
  }

  protected get title(): string {
    switch (this.mode()) {
      case 'create_area':
        return 'Nueva área principal';
      case 'create_subarea':
        return 'Nueva subárea';
      case 'edit_area':
        return 'Editar área';
      case 'edit_subarea':
        return 'Editar subárea';
    }
  }

  protected get isSubarea(): boolean {
    return this.mode() === 'create_subarea' || this.mode() === 'edit_subarea';
  }

  protected get isEdit(): boolean {
    return this.mode() === 'edit_area' || this.mode() === 'edit_subarea';
  }

  protected onClose(): void {
    this.changes.leave(() => {
      this.errorMessage.set(null);
      this.closeDrawer.emit();
    });
  }

  protected async onImageSelected(event: Event): Promise<void> {
    const picker = event.target as HTMLInputElement;
    const file = picker.files?.[0];
    // Permite volver a elegir el mismo archivo después de quitarlo.
    picker.value = '';
    if (!file) return;

    const request = ++this.imageRequest;
    this.imageError.set(null);
    this.readingImage.set(true);
    try {
      const preview = await toSmallDataUrl(file, IMAGE_MAX_SIDE);
      if (request === this.imageRequest) this.imagePreview.set(preview);
    } catch {
      if (request === this.imageRequest) {
        this.imageError.set('No pudimos leer esa imagen. Prueba con una foto JPG, PNG o WebP.');
      }
    } finally {
      if (request === this.imageRequest) this.readingImage.set(false);
    }
  }

  protected clearImage(): void {
    this.imageRequest += 1;
    this.readingImage.set(false);
    this.imagePreview.set(null);
    this.imageError.set(null);
  }

  private imageChange(): Blob | null | undefined {
    const current = this.imagePreview();
    const saved = this.initialData()?.imageUrl ?? null;
    if (current === saved) return undefined;
    return current ? dataUrlToBlob(current) : null;
  }

  protected onSubmit(): void {
    if (this.saving() || this.readingImage()) return;
    const trimmed = this.name().trim();
    if (!trimmed) {
      this.errorMessage.set('El nombre es obligatorio.');
      return;
    }
    if (trimmed.length > 160) {
      this.errorMessage.set('El nombre no debe superar los 160 caracteres.');
      return;
    }

    this.submitForm.emit({
      name: trimmed,
      description: this.description().trim(),
      image: this.imageChange(),
    });
  }
}
