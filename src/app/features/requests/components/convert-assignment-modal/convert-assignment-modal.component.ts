import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IconComponent } from '@shared/components/icon/icon.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import { AreasService } from '../../../projects/services/areas.service';
import { RequestsService } from '../../services/requests.service';
import type { ConvertToAssignmentDto, RequestItem } from '../../models/request.model';
import { DateFieldComponent } from '@shared/components/date-field/date-field.component';
import { ButtonComponent } from '@shared/components/button/button.component';
import { NumberFieldComponent } from '@shared/components/number-field/number-field.component';
import { trackChanges } from '@shared/utils/unsaved-changes';

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());

@Component({
  selector: 'sg-convert-assignment-modal',
  standalone: true,
  imports: [NumberFieldComponent, ButtonComponent, DateFieldComponent, CommonModule, FormsModule, IconComponent, SelectComponent],
  templateUrl: './convert-assignment-modal.component.html',
  styleUrl: './convert-assignment-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConvertAssignmentModalComponent {
  private readonly requestsService = inject(RequestsService);
  private readonly areasService = inject(AreasService);

  readonly isOpen = input<boolean>(false);
  readonly request = input<RequestItem | null>(null);

  readonly converted = output<ConvertToAssignmentDto>();

  readonly cancelled = output<void>();

  readonly titleInput = signal('');
  readonly selectedCollaborator = signal('');
  readonly selectedArea = signal('');
  readonly dueDate = signal(today());
  readonly estimatedMinutes = signal(60);
  readonly errorMessage = signal('');
  readonly minDate = today();

  readonly collaboratorOptions = computed<readonly SelectOption[]>(() =>
    this.requestsService.collaborators().map((c) => ({ value: c.id, label: c.name })),
  );

  readonly areaOptions = computed<readonly SelectOption[]>(() => [
    { value: '', label: 'Sin área específica' },
    ...this.areasService
      .optionsOf(this.request()?.projectId ?? '')
      .map((a) => ({ value: a.value, label: a.label })),
  ]);

  private readonly requestId = computed(() => this.request()?.id);

  private readonly changes = trackChanges(() => [
    this.titleInput(),
    this.selectedCollaborator(),
    this.selectedArea(),
    this.dueDate(),
    this.estimatedMinutes(),
  ], () => this.isOpen());

  constructor() {
    // Cada vez que se abre: se propone el título y se cargan las áreas del proyecto.
    effect(() => {
      const id = this.requestId();
      if (!this.isOpen() || !id) return;
      untracked(() => {
        const req = this.request()!;
        this.titleInput.set(`Atención de novedad: ${req.spaceLocation} · ${req.categoryLabel}`.slice(0, 200));
        this.selectedCollaborator.set(req.assignedEmployeeId ?? '');
        this.selectedArea.set('');
        this.dueDate.set(today());
        this.changes.start();
        this.areasService.load(req.projectId).subscribe({ error: () => undefined });
      });
    });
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

    if (!this.dueDate()) {
      this.errorMessage.set('Indica la fecha límite.');
      return;
    }

    this.errorMessage.set('');
    this.converted.emit({
      title,
      collaboratorId: this.selectedCollaborator(),
      areaId: this.selectedArea() || undefined,
      estimatedMinutes: this.estimatedMinutes() || 60,
      dueDate: this.dueDate(),
    });
  }

  onCancel(): void {
    this.changes.leave(() => {
      this.errorMessage.set('');
      this.cancelled.emit();
    });
  }
}
