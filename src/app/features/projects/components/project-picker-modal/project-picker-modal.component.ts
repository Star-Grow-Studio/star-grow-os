import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IconComponent } from '@shared/components/icon/icon.component';
import { ProjectsService } from '../../services/projects.service';
import { ProjectNavigationCoordinator } from '../../services/project-navigation-coordinator.service';
import type { ProjectItem, ProjectStatus } from '../../models/project.model';

export interface ProjectFilterOption {
  readonly id: string;
  readonly label: string;
}

@Component({
  selector: 'sg-project-picker-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  templateUrl: './project-picker-modal.component.html',
  styleUrl: './project-picker-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectPickerModalComponent {
  private readonly coordinator = inject(ProjectNavigationCoordinator);
  private readonly projectsService = inject(ProjectsService);

  readonly isOpen = this.coordinator.isPickerOpen;
  readonly targetAction = this.coordinator.pickerTargetAction;

  readonly allProjects = this.projectsService.projects;

  readonly searchQuery = signal('');
  readonly selectedStatus = signal<string>('all');

  readonly statusOptions: readonly ProjectFilterOption[] = [
    { id: 'all', label: 'Todos' },
    { id: 'in_progress', label: 'En curso' },
    { id: 'completed', label: 'Completado' },
    { id: 'not_started', label: 'Sin iniciar' },
  ];

  readonly filteredProjects = computed<readonly ProjectItem[]>(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const status = this.selectedStatus();

    return this.allProjects().filter((p) => {
      if (
        query &&
        !p.name.toLowerCase().includes(query) &&
        !p.code.toLowerCase().includes(query) &&
        !p.client.toLowerCase().includes(query)
      ) {
        return false;
      }

      if (status !== 'all' && p.status !== status) {
        return false;
      }

      return true;
    });
  });

  protected close(): void {
    this.coordinator.closePicker();
    this.resetFilters();
  }

  protected selectProject(project: ProjectItem): void {
    this.coordinator.selectProject(project.id);
    this.resetFilters();
  }

  protected setStatus(statusId: string): void {
    this.selectedStatus.set(statusId);
  }

  protected resetFilters(): void {
    this.searchQuery.set('');
    this.selectedStatus.set('all');
  }

  protected getStatusLabel(status: ProjectStatus): string {
    switch (status) {
      case 'in_progress':
        return 'En curso';
      case 'completed':
        return 'Completado';
      case 'not_started':
        return 'Sin iniciar';
      case 'cancelled':
        return 'Cancelado';
    }
  }

  protected getStatusClass(status: ProjectStatus): string {
    switch (status) {
      case 'in_progress':
        return 'status-badge--in-progress';
      case 'completed':
        return 'status-badge--completed';
      case 'not_started':
        return 'status-badge--not-started';
      case 'cancelled':
        return 'status-badge--cancelled';
    }
  }
}
