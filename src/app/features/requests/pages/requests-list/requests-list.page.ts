import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  type Signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';

import { IconComponent } from '@shared/components/icon/icon.component';
import { BadgeComponent } from '@shared/components/badge/badge.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import { RequestsService, type CollaboratorOption } from '../../services/requests.service';
import type {
  ProjectPortalConfig,
  RequestCategory,
  RequestFilters,
  RequestItem,
  RequestKpis,
  RequestPriority,
  RequestStatus,
} from '../../models/request.model';
import {
  REQUEST_CATEGORY_LABELS,
  REQUEST_PRIORITY_LABELS,
  REQUEST_STATUS_MAP,
} from '../../models/request.model';
import { PortalConfigDrawerComponent } from '../../components/portal-config-drawer/portal-config-drawer.component';
import { ButtonComponent } from '@shared/components/button/button.component';

@Component({
  selector: 'sg-requests-list-page',
  standalone: true,
  imports: [ButtonComponent, 
    CommonModule,
    RouterLink,
    IconComponent,
    BadgeComponent,
    SelectComponent,
    PortalConfigDrawerComponent,
  ],
  templateUrl: './requests-list.page.html',
  styleUrl: './requests-list.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RequestsListPage {
  private readonly requestsService = inject(RequestsService);
  private readonly router = inject(Router);

  // Filtros reactivos
  readonly searchTerm = signal('');
  readonly projectFilter = signal<string>('all');
  readonly statusFilter = signal<RequestStatus | 'all'>('all');
  readonly categoryFilter = signal<RequestCategory | 'all'>('all');
  readonly assigneeFilter = signal<string>('all');

  // Estado del drawer de configuración de portal
  readonly isPortalDrawerOpen = signal(false);
  readonly selectedConfigProject = signal<string>('');

  readonly kpis: Signal<RequestKpis>;
  readonly allRequests: Signal<readonly RequestItem[]>;
  readonly collaborators: Signal<readonly CollaboratorOption[]>;
  readonly canManage: Signal<boolean>;

  readonly statusOptions: readonly SelectOption[] = [
    { value: 'all', label: 'Estado: Todos' },
    { value: 'RECEIVED', label: 'Recibidas' },
    { value: 'IN_REVIEW', label: 'En revisión' },
    { value: 'ASSIGNED', label: 'Asignadas' },
    { value: 'IN_PROGRESS', label: 'En progreso' },
    { value: 'WAITING_REQUESTER', label: 'Esperando reportante' },
    { value: 'RESOLVED', label: 'Resueltas' },
    { value: 'CLOSED', label: 'Cerradas' },
    { value: 'REJECTED', label: 'Rechazadas' },
  ];

  readonly categoryOptions: readonly SelectOption[] = [
    { value: 'all', label: 'Categoría: Todas' },
    { value: 'maintenance', label: 'Mantenimiento' },
    { value: 'cleaning', label: 'Aseo y servicios' },
    { value: 'security', label: 'Seguridad' },
    { value: 'admin', label: 'Administrativa' },
    { value: 'complaint', label: 'Queja o reclamo' },
    { value: 'other', label: 'Otro' },
  ];

  readonly projectOptions = computed<readonly SelectOption[]>(() => [
    { value: 'all', label: 'Proyecto: Todos' },
    ...this.requestsService.portalConfigs().map((c) => ({
      value: c.projectId,
      label: c.projectName,
    })),
  ]);

  readonly currentProjectPortalRoute = computed<string>(() => {
    const selected = this.projectFilter();
    const projectId = selected !== 'all' ? selected : this.selectedConfigProject();
    const configs = this.requestsService.portalConfigs();
    const cfg = configs.find((c) => c.projectId === projectId) ?? configs.find((c) => c.isEnabled) ?? configs[0];
    return cfg ? `/solicitudes/${cfg.slug}` : '/app/novedades';
  });

  readonly assigneeOptions = computed<readonly SelectOption[]>(() => [
    { value: 'all', label: 'Responsable: Todos' },
    ...this.collaborators().map((c) => ({ value: c.id, label: c.name })),
  ]);

  readonly hasActiveFilters = computed(
    () =>
      this.searchTerm().trim().length > 0 ||
      this.projectFilter() !== 'all' ||
      this.statusFilter() !== 'all' ||
      this.categoryFilter() !== 'all' ||
      this.assigneeFilter() !== 'all'
  );

  readonly filteredRequests = computed(() => {
    const filters: RequestFilters = {
      search: this.searchTerm(),
      projectId: this.projectFilter(),
      status: this.statusFilter(),
      category: this.categoryFilter(),
      assignedEmployeeId: this.assigneeFilter(),
    };
    return this.requestsService.getRequests(filters);
  });

  constructor() {
    this.kpis = this.requestsService.kpis;
    this.allRequests = this.requestsService.requests;
    this.collaborators = this.requestsService.collaborators;
    this.canManage = computed(() => this.requestsService.canManageRequests());
    this.requestsService.load();
    this.requestsService.loadPortals();
    this.requestsService.loadCollaborators();
    this.requestsService
      .changes()
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.requestsService.load());
  }

  onSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.searchTerm.set(target.value);
  }

  setStatusFilter(value: string): void {
    this.statusFilter.set(value as RequestStatus | 'all');
  }

  setCategoryFilter(value: string): void {
    this.categoryFilter.set(value as RequestCategory | 'all');
  }

  resetFilters(): void {
    this.searchTerm.set('');
    this.projectFilter.set('all');
    this.statusFilter.set('all');
    this.categoryFilter.set('all');
    this.assigneeFilter.set('all');
  }

  openPortalDrawer(projectId?: string): void {
    if (projectId) {
      this.selectedConfigProject.set(projectId);
    } else if (this.projectFilter() !== 'all') {
      this.selectedConfigProject.set(this.projectFilter());
    } else {
      this.selectedConfigProject.set(this.requestsService.portalConfigs()[0]?.projectId ?? '');
    }
    this.isPortalDrawerOpen.set(true);
  }

  closePortalDrawer(): void {
    this.isPortalDrawerOpen.set(false);
  }

  getStatusMeta(status: RequestStatus) {
    return REQUEST_STATUS_MAP[status];
  }

  getCategoryLabel(category: RequestCategory): string {
    return REQUEST_CATEGORY_LABELS[category] || category;
  }

  getPriorityMeta(priority: RequestPriority) {
    return REQUEST_PRIORITY_LABELS[priority];
  }

  getInitials(name: string): string {
    if (!name) return 'IN';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  }

  formatDate(isoString: string): string {
    try {
      const date = new Date(isoString);
      return new Intl.DateTimeFormat('es-CO', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }).format(date);
    } catch {
      return isoString;
    }
  }

  navigateToDetail(requestId: string): void {
    this.router.navigate(['/app/novedades', requestId]);
  }
}
