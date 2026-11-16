import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';

import {
  FilterDrawerComponent,
  IconComponent,
  OperaMetricCardComponent,
  SelectComponent,
  type FilterGroup,
  type FilterState,
  type SelectOption,
} from '@shared/components';
import { ProjectsService } from '../../services/projects.service';
import type { ProjectStatus } from '../../models/project.model';

@Component({
  selector: 'sg-projects-list-page',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    FormsModule,
    IconComponent,
    FilterDrawerComponent,
    OperaMetricCardComponent,
    SelectComponent,
  ],
  templateUrl: './projects-list.page.html',
  styleUrl: './projects-list.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectsListPage {
  private readonly router = inject(Router);
  private readonly projectsService = inject(ProjectsService);

  protected readonly kpis = this.projectsService.kpis;
  protected readonly allProjects = this.projectsService.projects;

  // Filter drawer state
  protected readonly isFilterDrawerOpen = signal(false);
  protected readonly activeFilters = signal<FilterState>({});

  // Quick toolbar state
  protected readonly searchQuery = signal('');
  protected readonly selectedClient = signal('all');
  protected readonly selectedOwner = signal('all');
  protected readonly selectedStatus = signal('all');

  // Action Menu Dropdown state
  protected readonly activeMenuProjectId = signal<string | null>(null);

  // Filter groups configuration for sg-filter-drawer
  protected readonly filterGroups: readonly FilterGroup[] = [
    {
      id: 'status',
      label: 'Estado del proyecto',
      placeholder: 'Selecciona estado',
      isDropdown: true,
      options: [
        { id: 'in_progress', label: 'En curso' },
        { id: 'completed', label: 'Completado' },
        { id: 'not_started', label: 'Sin iniciar' },
        { id: 'cancelled', label: 'Cancelado' },
      ],
    },
    {
      id: 'owner',
      label: 'Responsable',
      placeholder: 'Selecciona responsable',
      isDropdown: true,
      options: [
        { id: 'Carlos Pérez', label: 'Carlos Pérez' },
        { id: 'Laura Gómez', label: 'Laura Gómez' },
        { id: 'Andrés Ruiz', label: 'Andrés Ruiz' },
      ],
    },
    {
      id: 'client',
      label: 'Cliente',
      placeholder: 'Selecciona cliente',
      isDropdown: true,
      options: [
        { id: 'Grupo Nuvolí', label: 'Grupo Nuvolí' },
        { id: 'Portal Del Prado S.A.S', label: 'Portal Del Prado S.A.S' },
        { id: 'Inversiones Metropolitanas', label: 'Inversiones Metropolitanas' },
        { id: 'Secretaría de Cultura', label: 'Secretaría de Cultura' },
        { id: 'Red Hospitalaria Distrital', label: 'Red Hospitalaria Distrital' },
      ],
    },
  ];

  // Distinct client and owner lists for toolbar selects
  protected readonly clientOptions = computed(() => {
    const clients = new Set(this.allProjects().map((p) => p.client));
    return Array.from(clients);
  });

  protected readonly ownerOptions = computed(() => {
    const owners = new Set(this.allProjects().map((p) => p.owner));
    return Array.from(owners);
  });

  protected readonly clientSelectOptions = computed<readonly SelectOption[]>(() => [
    { value: 'all', label: 'Todos los clientes' },
    ...this.clientOptions().map((c) => ({ value: c, label: c })),
  ]);

  protected readonly ownerSelectOptions = computed<readonly SelectOption[]>(() => [
    { value: 'all', label: 'Todos los responsables' },
    ...this.ownerOptions().map((o) => ({ value: o, label: o })),
  ]);

  protected readonly statusSelectOptions: readonly SelectOption[] = [
    { value: 'all', label: 'Todos los estados' },
    { value: 'in_progress', label: 'En curso' },
    { value: 'completed', label: 'Completado' },
    { value: 'not_started', label: 'Sin iniciar' },
    { value: 'cancelled', label: 'Cancelado' },
  ];

  // Filtered projects
  protected readonly filteredProjects = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const client = this.selectedClient();
    const owner = this.selectedOwner();
    const status = this.selectedStatus();
    const drawerFilters = this.activeFilters();

    return this.allProjects().filter((p) => {
      if (
        query &&
        !p.name.toLowerCase().includes(query) &&
        !p.code.toLowerCase().includes(query) &&
        !p.client.toLowerCase().includes(query)
      ) {
        return false;
      }

      if (client !== 'all' && p.client !== client) return false;
      if (owner !== 'all' && p.owner !== owner) return false;
      if (status !== 'all' && p.status !== status) return false;

      if (drawerFilters['status']?.length && !drawerFilters['status'].includes(p.status)) {
        return false;
      }
      if (drawerFilters['owner']?.length && !drawerFilters['owner'].includes(p.owner)) {
        return false;
      }
      if (drawerFilters['client']?.length && !drawerFilters['client'].includes(p.client)) {
        return false;
      }

      return true;
    });
  });

  protected openFilterDrawer(): void {
    this.isFilterDrawerOpen.set(true);
  }

  protected closeFilterDrawer(): void {
    this.isFilterDrawerOpen.set(false);
  }

  protected handleFilterApplied(filters: FilterState): void {
    this.activeFilters.set(filters);
  }

  // Action Menu Dropdown
  protected toggleActionMenu(projectId: string, event: Event): void {
    event.stopPropagation();
    this.activeMenuProjectId.update((curr) => (curr === projectId ? null : projectId));
  }

  protected closeActionMenu(): void {
    this.activeMenuProjectId.set(null);
  }

  protected navigateToDetail(projectId: string): void {
    this.closeActionMenu();
    this.router.navigate(['/app/projects', projectId]);
  }

  protected navigateToAreas(projectId: string, event?: Event): void {
    event?.stopPropagation();
    this.closeActionMenu();
    this.router.navigate(['/app/projects', projectId, 'areas']);
  }

  protected triggerEdit(projectId: string, event: Event): void {
    event.stopPropagation();
    this.closeActionMenu();
    this.navigateToDetail(projectId);
  }

  protected triggerAssign(projectId: string, event: Event): void {
    event.stopPropagation();
    this.closeActionMenu();
    this.router.navigate(['/app/assignments'], { queryParams: { projectId } });
  }

  protected triggerArchive(projectId: string, event: Event): void {
    event.stopPropagation();
    this.closeActionMenu();
  }

  protected navigateToNew(): void {
    this.router.navigate(['/app/projects/new']);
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
