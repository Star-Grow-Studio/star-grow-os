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

export type AreaFormMode = 'create_area' | 'create_subarea' | 'edit_area' | 'edit_subarea';

export interface AreaFormPayload {
  readonly name: string;
  readonly description: string;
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
  readonly initialData = input<{ name: string; description?: string } | undefined>();

  readonly closeDrawer = output<void>();
  readonly submitForm = output<AreaFormPayload>();

  protected readonly name = signal('');
  protected readonly description = signal('');
  protected readonly errorMessage = signal<string | null>(null);

  constructor() {
    effect(() => {
      const data = this.initialData();
      if (data) {
        this.name.set(data.name || '');
        this.description.set(data.description || '');
      } else {
        this.name.set('');
        this.description.set('');
      }
      this.errorMessage.set(null);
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
    this.errorMessage.set(null);
    this.closeDrawer.emit();
  }

  protected onSubmit(): void {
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
    });
  }
}
