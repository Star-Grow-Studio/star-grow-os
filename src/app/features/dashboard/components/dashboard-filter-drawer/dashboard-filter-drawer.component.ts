import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
  signal,
} from '@angular/core';

import { IconComponent } from '@shared/components/icon/icon.component';
import type { DashboardFilterCriteria, DashboardFilterOption } from '../../models/dashboard-filter.model';

const DEFAULT_PROJECT_OPTIONS: readonly DashboardFilterOption[] = [
  { id: 'p1', label: 'Conjunto Residencial Nuvolí 53' },
  { id: 'p2', label: 'CC Portal Del Prado' },
  { id: 'p3', label: 'Torre Empresarial' },
  { id: 'p4', label: 'Teatro Amira de la Rosa' },
  { id: 'p5', label: 'Hospital Barranquilla' },
];

const DEFAULT_EMPLOYEE_OPTIONS: readonly DashboardFilterOption[] = [
  { id: 'e1', label: 'Carlos Pérez' },
  { id: 'e2', label: 'Laura Gómez' },
  { id: 'e3', label: 'Andrés Ruiz' },
];

const DEFAULT_ACTIVITY_OPTIONS: readonly DashboardFilterOption[] = [
  { id: 'a1', label: 'Limpieza área común' },
  { id: 'a2', label: 'Mantenimiento zona 3' },
  { id: 'a3', label: 'Revisión de acabados' },
];

const DEFAULT_PROJECT_STATUSES: readonly DashboardFilterOption[] = [
  { id: 'completed', label: 'Completados' },
  { id: 'in_progress', label: 'En curso' },
  { id: 'not_started', label: 'Sin iniciar' },
  { id: 'cancelled', label: 'Cancelados' },
];

const DEFAULT_ASSIGNMENT_STATUSES: readonly DashboardFilterOption[] = [
  { id: 'pending', label: 'Pendientes' },
  { id: 'in_progress', label: 'En curso' },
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
  @Input() selectedDateRangeLabel = signal('14 Julio, 2023 - 14 Agosto, 2023');

  @Output() readonly closed = new EventEmitter<void>();
  @Output() readonly filterApplied = new EventEmitter<DashboardFilterCriteria>();

  protected readonly projectOptions = DEFAULT_PROJECT_OPTIONS;
  protected readonly employeeOptions = DEFAULT_EMPLOYEE_OPTIONS;
  protected readonly activityOptions = DEFAULT_ACTIVITY_OPTIONS;
  protected readonly projectStatusOptions = DEFAULT_PROJECT_STATUSES;
  protected readonly assignmentStatusOptions = DEFAULT_ASSIGNMENT_STATUSES;

  protected readonly openSections = signal<Record<string, boolean>>({
    projects: true,
    employees: false,
    activities: false,
  });

  protected readonly selectedProjects = signal<string[]>(['p1']);
  protected readonly selectedEmployees = signal<string[]>(['e1']);
  protected readonly selectedActivities = signal<string[]>(['a1']);
  protected readonly selectedProjectStatuses = signal<string[]>(['in_progress']);
  protected readonly selectedAssignmentStatuses = signal<string[]>(['in_progress']);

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
      dateRange: {
        startDate: '2023-07-14',
        endDate: '2023-08-14',
        label: this.selectedDateRangeLabel(),
      },
      projectIds: this.selectedProjects(),
      employeeIds: this.selectedEmployees(),
      activityIds: this.selectedActivities(),
      projectStatuses: this.selectedProjectStatuses(),
      assignmentStatuses: this.selectedAssignmentStatuses(),
    });
    this.close();
  }
}
