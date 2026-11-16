import {
  ChangeDetectionStrategy,
  Component,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';

import { IconComponent } from '@shared/components/icon/icon.component';
import {
  DateRangePickerComponent,
  type DateRangeValue,
} from '@shared/components/date-range-picker/date-range-picker.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import { ProjectItem, ProjectStatus } from '../../models/project.model';

export interface ProjectEditPayload {
  owner: string;
  status: ProjectStatus;
  startDate: string;
  endDate: string;
  description: string;
}

@Component({
  selector: 'sg-project-edit-drawer',
  standalone: true,
  imports: [FormsModule, IconComponent, DateRangePickerComponent, SelectComponent],
  templateUrl: './project-edit-drawer.component.html',
  styleUrl: './project-edit-drawer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectEditDrawerComponent {
  readonly project = input.required<ProjectItem>();
  readonly isOpen = input<boolean>(false);

  readonly closeDrawer = output<void>();
  readonly saveChanges = output<ProjectEditPayload>();

  readonly owner = signal('');
  readonly status = signal<ProjectStatus>('in_progress');
  readonly startDate = signal('');
  readonly endDate = signal('');
  readonly description = signal('');

  readonly ownerOptions = [
    'Laura Sánchez',
    'Carlos Mendoza',
    'Ana Lucía Torres',
    'Martín Gómez',
    'Pedro Pablo Navas',
  ];

  readonly statusOptions: readonly SelectOption[] = [
    { value: 'in_progress', label: 'En curso' },
    { value: 'completed', label: 'Completado' },
    { value: 'not_started', label: 'Sin iniciar' },
    { value: 'cancelled', label: 'Cancelado' },
  ];

  protected onStatusChanged(val: string): void {
    this.status.set(val as ProjectStatus);
  }

  constructor() {
    effect(() => {
      const p = this.project();
      if (p) {
        this.owner.set(p.owner || '');
        this.status.set(p.status || 'in_progress');
        this.startDate.set(p.startDate || '');
        this.endDate.set(p.endDate || '');
        this.description.set(p.description || '');
      }
    });
  }

  onDatesRangeChanged(range: DateRangeValue): void {
    this.startDate.set(range.startFormatted);
    this.endDate.set(range.endFormatted);
  }

  onClose(): void {
    this.closeDrawer.emit();
  }

  onSave(): void {
    this.saveChanges.emit({
      owner: this.owner(),
      status: this.status(),
      startDate: this.startDate(),
      endDate: this.endDate(),
      description: this.description(),
    });
  }
}
