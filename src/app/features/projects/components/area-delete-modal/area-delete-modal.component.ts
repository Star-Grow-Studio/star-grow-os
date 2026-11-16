import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IconComponent } from '@shared/components/icon/icon.component';
import type { AreaDependencyCheck } from '../../models/area.model';

@Component({
  selector: 'sg-area-delete-modal',
  standalone: true,
  imports: [CommonModule, IconComponent],
  templateUrl: './area-delete-modal.component.html',
  styleUrl: './area-delete-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AreaDeleteModalComponent {
  readonly isOpen = input<boolean>(false);
  readonly areaName = input<string>('');
  readonly isSubarea = input<boolean>(false);
  readonly dependencyCheck = input<AreaDependencyCheck>({
    canDelete: true,
    subareasCount: 0,
    assignmentsCount: 0,
    tasksCount: 0,
  });

  readonly closeModal = output<void>();
  readonly confirmDelete = output<void>();

  protected onClose(): void {
    this.closeModal.emit();
  }

  protected onConfirm(): void {
    this.confirmDelete.emit();
  }
}
