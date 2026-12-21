import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
  input,
  signal,
} from '@angular/core';

import { IconComponent } from '@shared/components/icon/icon.component';
import type { DashboardFilterCriteria, DashboardFilterOption } from '../../models/dashboard-filter.model';

const DEFAULT_PROJECT_STATUSES: readonly DashboardFilterOption[] = [
  { id: 'completed', label: 'Completados' },
  { id: 'in_progress', label: 'En curso' },
  { id: 'not_started', label: 'Sin iniciar' },
  { id: 'cancelled', label: 'Cancelados' },
];

const DEFAULT_ASSIGNMENT_STATUSES: readonly DashboardFilterOption[] = [
  { id: 'pending', label: 'Pendientes' },
  { id: 'in_progress', label: 'En curso' },
  { id: 'stand_by', label: 'En espera' },
  { id: 'completed', label: 'Completadas' },
];

/**
 * Drawer component for filtering dashboard data.
 * Adheres to SRP by handling filter selection UI and emitting structured criteria.
 */
@Component({
  selector: 'sg-dashboard-filter-drawer',
  imports: [IconComponent],
  templateUrl: './dashboard-filter-drawer.component.html',
  styleUrl: './dashboard-filter-drawer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardFilterDrawerComponent {
  @Input() isOpen = signal(false);
  @Input() selectedDateRangeLabel = signal('');

  @Output() readonly closed = new EventEmitter<void>();
  @Output() readonly filterApplied = new EventEmitter<DashboardFilterCriteria>();

  readonly projectOptions = input<readonly DashboardFilterOption[]>([]);
  readonly employeeOptions = input<readonly DashboardFilterOption[]>([]);
  readonly activityOptions = input<readonly DashboardFilterOption[]>([]);
  /** Falso para quien no tiene asignaciones. */
  readonly showAssignmentStatus = input(true);

  protected readonly projectStatusOptions = DEFAULT_PROJECT_STATUSES;
  protected readonly assignmentStatusOptions = DEFAULT_ASSIGNMENT_STATUSES;

  protected readonly openSections = signal<Record<string, boolean>>({
    projects: true,
    employees: false,
    activities: false,
  });

  protected readonly selectedProjects = signal<string[]>([]);
  protected readonly selectedEmployees = signal<string[]>([]);
  protected readonly selectedActivities = signal<string[]>([]);
  protected readonly selectedProjectStatuses = signal<string[]>([]);
  protected readonly selectedAssignmentStatuses = signal<string[]>([]);

  protected isSectionOpen(sectionId: string): boolean {
    return Boolean(this.openSections()[sectionId]);
  }

  protected toggleSection(sectionId: string): void {
    this.openSections.update((prev) => ({
      ...prev,
      [sectionId]: !prev[sectionId],
    }));
  }

  protected isOptionSelected(
    group: 'projects' | 'employees' | 'activities' | 'projectStatuses' | 'assignmentStatuses',
    id: string
  ): boolean {
    switch (group) {
      case 'projects':
        return this.selectedProjects().includes(id);
      case 'employees':
        return this.selectedEmployees().includes(id);
      case 'activities':
        return this.selectedActivities().includes(id);
      case 'projectStatuses':
        return this.selectedProjectStatuses().includes(id);
      case 'assignmentStatuses':
        return this.selectedAssignmentStatuses().includes(id);
    }
  }

  protected toggleOption(
    group: 'projects' | 'employees' | 'activities' | 'projectStatuses' | 'assignmentStatuses',
    id: string
  ): void {
    const updateFn = (list: string[]) =>
      list.includes(id) ? list.filter((item) => item !== id) : [...list, id];

    switch (group) {
      case 'projects':
        this.selectedProjects.update(updateFn);
        break;
      case 'employees':
        this.selectedEmployees.update(updateFn);
        break;
      case 'activities':
        this.selectedActivities.update(updateFn);
        break;
      case 'projectStatuses':
        this.selectedProjectStatuses.update(updateFn);
        break;
      case 'assignmentStatuses':
        this.selectedAssignmentStatuses.update(updateFn);
        break;
    }
  }

  protected close(): void {
    this.closed.emit();
  }

  protected clearFilters(): void {
    this.selectedProjects.set([]);
    this.selectedEmployees.set([]);
    this.selectedActivities.set([]);
    this.selectedProjectStatuses.set([]);
    this.selectedAssignmentStatuses.set([]);
  }

  protected applyFilters(): void {
    this.filterApplied.emit({
      projectIds: this.selectedProjects(),
      employeeIds: this.selectedEmployees(),
      activities: this.selectedActivities(),
      projectStatuses: this.selectedProjectStatuses(),
      assignmentStatuses: this.selectedAssignmentStatuses(),
    });
    this.close();
  }
}
