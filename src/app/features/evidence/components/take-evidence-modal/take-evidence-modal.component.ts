import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '@shared/components/icon/icon.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import type { CreateEvidenceDto } from '../../models/evidence.model';

@Component({
  selector: 'sg-take-evidence-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent, SelectComponent],
  templateUrl: './take-evidence-modal.component.html',
  styleUrl: './take-evidence-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TakeEvidenceModalComponent {
  readonly isOpen = input<boolean>(false);
  readonly isEmployee = input<boolean>(false);
  readonly projectOptions = input<readonly SelectOption[]>([]);
  readonly assignmentOptions = input<readonly SelectOption[]>([]);

  readonly close = output<void>();
  readonly createEvidence = output<CreateEvidenceDto>();

  readonly title = signal('');
  readonly description = signal('');
  readonly selectedProjectId = signal('p-1');
  readonly selectedAssignmentId = signal('asg-204');
  readonly previewDataUrl = signal<string | null>(null);
  readonly errorMessage = signal('');
  readonly isSubmitting = signal(false);

  // Muestra opciones de proyectos filtrando 'all'
  readonly validProjectOptions = computed(() => {
    return this.projectOptions().filter((p) => p.value !== 'all');
  });

  readonly validAssignmentOptions = computed(() => {
    return this.assignmentOptions().filter((a) => a.value !== 'all');
  });

  onFileSelected(event: Event): void {
    const target = event.target as HTMLInputElement;
    if (!target.files || target.files.length === 0) return;

    const file = target.files[0];
    const reader = new FileReader();
    reader.onload = () => {
      this.previewDataUrl.set(reader.result as string);
    };
    reader.readAsDataURL(file);
  }

  useSamplePhoto(photoUrl: string): void {
    this.previewDataUrl.set(photoUrl);
  }

  onSubmit(): void {
    const t = this.title().trim();
    if (!t) {
      this.errorMessage.set('Por favor ingresa un título descriptivo para la fotografía.');
      return;
    }

    if (!this.selectedProjectId()) {
      this.errorMessage.set('Selecciona el proyecto al que pertenece la evidencia.');
      return;
    }

    if (!this.selectedAssignmentId()) {
      this.errorMessage.set('Selecciona la asignación vinculada.');
      return;
    }

    this.isSubmitting.set(true);
    this.createEvidence.emit({
      title: t,
      description: this.description().trim(),
      projectId: this.selectedProjectId(),
      assignmentId: this.selectedAssignmentId(),
      imageDataUrl: this.previewDataUrl() || undefined,
      latitude: 10.9685,
      longitude: -74.7813,
    });

    this.resetForm();
    this.isSubmitting.set(false);
  }

  onClose(): void {
    this.resetForm();
    this.close.emit();
  }

  private resetForm(): void {
    this.title.set('');
    this.description.set('');
    this.previewDataUrl.set(null);
    this.errorMessage.set('');
    this.isSubmitting.set(false);
  }
}
