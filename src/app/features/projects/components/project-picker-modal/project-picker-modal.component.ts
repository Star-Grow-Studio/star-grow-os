import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, catchError, debounceTime, of, switchMap } from 'rxjs';

import { IconComponent } from '@shared/components/icon/icon.component';
import { ProjectsService } from '../../services/projects.service';
import { ProjectNavigationCoordinator } from '../../services/project-navigation-coordinator.service';
import {
  PROJECT_STATUS_LABELS,
  type ProjectItem,
  type ProjectStatus,
} from '../../models/project.model';

export interface ProjectFilterOption {
  readonly id: string;
  readonly label: string;
}

const PICKER_PAGE_SIZE = 50;
const SEARCH_DEBOUNCE_MS = 250;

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
  private readonly destroyRef = inject(DestroyRef);
  private readonly fetchRequests = new Subject<void>();

  readonly isOpen = this.coordinator.isPickerOpen;
  readonly targetAction = this.coordinator.pickerTargetAction;

  /** Resultados de la última consulta (propia: no comparte estado con el listado). */
  readonly filteredProjects = signal<readonly ProjectItem[]>([]);
  readonly total = signal(0);
  readonly isLoading = signal(false);

  readonly searchQuery = signal('');
  readonly selectedStatus = signal<string>('all');

  readonly statusOptions: readonly ProjectFilterOption[] = [
    { id: 'all', label: 'Todos' },
    { id: 'in_progress', label: 'En curso' },
    { id: 'completed', label: 'Completado' },
    { id: 'not_started', label: 'Sin iniciar' },
  ];

  constructor() {
    this.fetchRequests
      .pipe(
        debounceTime(SEARCH_DEBOUNCE_MS),
        switchMap(() => {
          this.isLoading.set(true);
          const status = this.selectedStatus();
          return this.projectsService
            .search({
              search: this.searchQuery().trim() || undefined,
              status: status === 'all' ? undefined : (status as ProjectStatus),
              sortBy: 'name',
              sortDir: 'asc',
              limit: PICKER_PAGE_SIZE,
              offset: 0,
            })
            .pipe(catchError(() => of(null)));
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((page) => {
        this.isLoading.set(false);
        if (!page) return;
        this.filteredProjects.set(page.items);
        this.total.set(page.total);
      });

    // Al abrir el selector se trae la lista actualizada.
    effect(() => {
      if (this.isOpen()) untracked(() => this.fetchRequests.next());
    });
  }

  protected onSearchChanged(value: string): void {
    this.searchQuery.set(value);
    this.fetchRequests.next();
  }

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
    this.fetchRequests.next();
  }

  protected resetFilters(): void {
    this.searchQuery.set('');
    this.selectedStatus.set('all');
  }

  protected getStatusLabel(status: ProjectStatus): string {
    return PROJECT_STATUS_LABELS[status];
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
