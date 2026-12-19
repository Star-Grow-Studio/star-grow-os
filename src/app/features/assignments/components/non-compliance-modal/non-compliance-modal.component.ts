import {
  ChangeDetectionStrategy,
  Component,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '@shared/components/icon/icon.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import type {
  CreateNonComplianceDto,
  NonComplianceSeverity,
  NonComplianceType,
} from '../../models/assignment.model';
import { DateFieldComponent } from '@shared/components/date-field/date-field.component';
import { ButtonComponent } from '@shared/components/button/button.component';

@Component({
  selector: 'sg-non-compliance-modal',
  standalone: true,
  imports: [ButtonComponent, DateFieldComponent, CommonModule, FormsModule, IconComponent, SelectComponent],
  templateUrl: './non-compliance-modal.component.html',
  styleUrl: './non-compliance-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NonComplianceModalComponent {
  readonly isOpen = input<boolean>(false);
  readonly assignmentId = input.required<string>();
  readonly assignmentCode = input<string>('A-000');
  readonly assignmentTitle = input<string>('');

  readonly closeModal = output<void>();
  readonly registered = output<CreateNonComplianceDto>();

  protected readonly title = signal<string>('');
  protected readonly description = signal<string>('');
  protected readonly type = signal<NonComplianceType>('plazo');
  protected readonly severity = signal<NonComplianceSeverity>('alta');
  protected readonly correctiveAction = signal<string>('');
  protected readonly dueDate = signal<string>('');
  protected readonly errorMessage = signal<string | null>(null);

  readonly typeOptions: readonly SelectOption[] = [
    { value: 'plazo', label: 'Incumplimiento de Plazo / Cronograma' },
    { value: 'calidad', label: 'Calidad o Especificación Técnica' },
    { value: 'seguridad', label: 'Seguridad y Salud en el Trabajo (SST)' },
    { value: 'materiales', label: 'Falta o Defecto de Materiales' },
    { value: 'otro', label: 'Otra novedad' },
  ];

  readonly severityOptions: readonly SelectOption[] = [
    { value: 'baja', label: 'Baja (Sin impacto directo en ruta crítica)' },
    { value: 'media', label: 'Media (Afecta cronograma de frente de obra)' },
    { value: 'alta', label: 'Alta (Detiene actividades críticas)' },
    { value: 'critica', label: 'Crítica (Riesgo estructural / legal / seguridad)' },
  ];

  constructor() {
    effect(() => {
      if (this.isOpen()) {
        this.title.set(`Plazo no cumplido en ${this.assignmentCode()}`);
        this.description.set('');
        this.type.set('plazo');
        this.severity.set('alta');
        this.correctiveAction.set('');
        // Fecha límite sugerida 3 días hacia adelante
        const futureDate = new Date();
        futureDate.setDate(futureDate.getDate() + 3);
        this.dueDate.set(futureDate.toISOString().split('T')[0]);
        this.errorMessage.set(null);
      }
    });
  }

  onSubmit(): void {
    const rawTitle = this.title().trim();
    if (!rawTitle) {
      this.errorMessage.set('El título del incumplimiento es obligatorio.');
      return;
    }

    const rawDesc = this.description().trim();
    if (!rawDesc) {
      this.errorMessage.set('Debes ingresar una descripción detallada de lo ocurrido.');
      return;
    }

    const dto: CreateNonComplianceDto = {
      assignmentId: this.assignmentId(),
      title: rawTitle,
      description: rawDesc,
      type: this.type(),
      severity: this.severity(),
      correctiveAction: this.correctiveAction().trim() || undefined,
      dueDate: this.dueDate() || undefined,
    };

    this.registered.emit(dto);
    this.closeModal.emit();
  }

  onClose(): void {
    this.closeModal.emit();
  }
}
