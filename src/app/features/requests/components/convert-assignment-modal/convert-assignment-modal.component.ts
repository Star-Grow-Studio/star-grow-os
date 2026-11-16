import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IconComponent } from '@shared/components/icon/icon.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import { RequestsService } from '../../services/requests.service';
import type { RequestItem } from '../../models/request.model';

@Component({
  selector: 'sg-convert-assignment-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent, SelectComponent],
  templateUrl: './convert-assignment-modal.component.html',
  styleUrl: './convert-assignment-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConvertAssignmentModalComponent {
  private readonly requestsService = inject(RequestsService);

  readonly isOpen = input<boolean>(false);
  readonly request = input<RequestItem | null>(null);

  readonly converted = output<{
    title: string;
    collaboratorId: string;
    areaId?: string;
    estimatedMinutes: number;
    description?: string;
  }>();

  readonly cancelled = output<void>();

  readonly titleInput = signal('');
  readonly selectedCollaborator = signal<string>('collab-2');
  readonly selectedArea = signal<string>('area-101');
  readonly estimatedMinutes = signal<number>(60);
  readonly errorMessage = signal('');

  readonly collaboratorOptions: readonly SelectOption[] = [
    { value: 'collab-1', label: 'Carlos Pérez (Operaciones de Campo)' },
    { value: 'collab-2', label: 'Laura Gómez (Técnica de Mantenimiento)' },
    { value: 'collab-3', label: 'Andrés Ruiz (Coordinador Eléctrico)' },
  ];

  readonly areaOptions: readonly SelectOption[] = [
    { value: 'area-101', label: 'Torre Residencial A' },
    { value: 'area-102', label: 'Zonas Comunes y Recreación' },
    { value: 'area-103', label: 'Sótano y Parqueaderos' },
  ];

  ngOnChanges(): void {
    const req = this.request();
    if (req) {
      this.titleInput.set(`Atención de novedad: ${req.spaceLocation} · ${req.categoryLabel}`);
      if (req.assignedEmployeeId) {
        this.selectedCollaborator.set(req.assignedEmployeeId);
      }
    }
  }

  onConfirm(): void {
    const title = this.titleInput().trim();
    if (!title) {
      this.errorMessage.set('El título de la asignación es obligatorio.');
      return;
    }

    if (!this.selectedCollaborator()) {
      this.errorMessage.set('Debes seleccionar un colaborador responsable.');
      return;
    }

    this.errorMessage.set('');
    this.converted.emit({
      title,
      collaboratorId: this.selectedCollaborator(),
      areaId: this.selectedArea() || undefined,
      estimatedMinutes: this.estimatedMinutes() || 60,
      description: this.request()?.description,
    });
  }

  onCancel(): void {
    this.errorMessage.set('');
    this.cancelled.emit();
  }
}
