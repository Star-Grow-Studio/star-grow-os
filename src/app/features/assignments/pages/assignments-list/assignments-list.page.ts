import {
  ChangeDetectionStrategy,
  Component,
  type Signal,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { IconComponent } from '@shared/components/icon/icon.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import { PermissionService } from '@core/permissions/services/permission.service';
import { UserRole } from '@core/permissions/models/role.model';
import { AssignmentsService } from '../../services/assignments.service';
import type {
  AssignmentFilters,
  AssignmentItem,
  AssignmentKPIs,
} from '../../models/assignment.model';
import { AssignmentFormModalComponent } from '../../components/assignment-form-modal/assignment-form-modal.component';
import { ButtonComponent } from '@shared/components/button/button.component';

@Component({
  selector: 'sg-assignments-list-page',
  standalone: true,
  imports: [ButtonComponent, 
    CommonModule,
    FormsModule,
    RouterLink,
    IconComponent,
    SelectComponent,
    AssignmentFormModalComponent,
  ],
  templateUrl: './assignments-list.page.html',
  styleUrl: './assignments-list.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AssignmentsListPage {
  private readonly assignmentsService: AssignmentsService;
  private readonly router: Router;
  private readonly permissionService?: PermissionService;
  private readonly route?: ActivatedRoute;

  // Rol simulado para pruebas directas en UI (?role=employee o ?role=admin)
  readonly simulatedRole = signal<UserRole | null>(null);

  readonly userRole = computed<UserRole>(() => {
    if (this.simulatedRole()) {
      return this.simulatedRole()!;
    }
    return this.permissionService?.primaryRole() ?? UserRole.TENANT_ADMIN;
  });

  /** `true` si el usuario activo es empleado */
  readonly isEmployee = computed(() => this.userRole() === UserRole.EMPLOYEE);

  readonly kpis: Signal<AssignmentKPIs>;
  readonly filteredAssignments: Signal<readonly AssignmentItem[]>;
  readonly activeFilters: Signal<AssignmentFilters>;

  // Modal para crear asignación rápida
  readonly isFormModalOpen = signal(false);

  // Paginación
  readonly currentPage = signal(1);
  readonly pageSize = 6;

  readonly totalPages = computed(() => {
    const total = this.filteredAssignments().length;
    return Math.max(1, Math.ceil(total / this.pageSize));
  });

  readonly paginatedAssignments = computed(() => {
    const list = this.filteredAssignments();
    const page = this.currentPage();
    const start = (page - 1) * this.pageSize;
    return list.slice(start, start + this.pageSize);
  });

  readonly paginationSummary = computed(() => {
    const total = this.filteredAssignments().length;
    if (total === 0) return '0 asignaciones';
    const page = this.currentPage();
    const start = (page - 1) * this.pageSize + 1;
    const end = Math.min(page * this.pageSize, total);
    return `Mostrando ${start}–${end} de ${total} asignaciones`;
  });

  // Opciones de filtros normalizadas para UI Directorio (SelectComponent)
  readonly projectFilterOptions: readonly SelectOption[] = [
    { value: 'all', label: 'Proyecto: Todos' },
    { value: 'p-1', label: 'Conjunto Residencial Nuvolí 53' },
    { value: 'p-2', label: 'CC Portal Del Prado' },
    { value: 'p-3', label: 'Torre Empresarial' },
    { value: 'p-4', label: 'Teatro Amira de la Rosa' },
    { value: 'p-5', label: 'Hospital Barranquilla' },
  ];

  readonly areaFilterOptions = computed<readonly SelectOption[]>(() => {
    const pid = this.activeFilters().projectId;
    if (pid === 'p-1') {
      return [
        { value: 'all', label: 'Área: Todas' },
        { value: 'area-101', label: 'Torre Residencial A' },
        { value: 'area-102', label: 'Zonas Comunes y Recreación' },
      ];
    }
    if (pid === 'p-2') {
      return [
        { value: 'all', label: 'Área: Todas' },
        { value: 'area-201', label: 'Plaza Central' },
        { value: 'area-202', label: 'Locales Comerciales' },
      ];
    }
    if (pid === 'p-5') {
      return [
        { value: 'all', label: 'Área: Todas' },
        { value: 'area-501', label: 'Urgencias y Pabellón A' },
      ];
    }
    return [
      { value: 'all', label: 'Área: Todas' },
      { value: 'Torre Residencial A', label: 'Torre Residencial A' },
      { value: 'Plaza Central', label: 'Plaza Central' },
      { value: 'Urgencias y Pabellón A', label: 'Urgencias y Pabellón A' },
    ];
  });

  readonly subareaFilterOptions = computed<readonly SelectOption[]>(() => {
    const aid = this.activeFilters().areaId;
    if (aid === 'area-101' || aid === 'Torre Residencial A') {
      return [
        { value: 'all', label: 'Subárea: Todas' },
        { value: 'Lobby y Recepción', label: 'Lobby y Recepción' },
        { value: 'Piso 1 - Apartamentos 101 a 104', label: 'Piso 1 - Apartamentos 101 a 104' },
        { value: 'Piso 2 - Apartamentos 201 a 204', label: 'Piso 2 - Apartamentos 201 a 204' },
      ];
    }
    if (aid === 'area-201' || aid === 'Plaza Central') {
      return [
        { value: 'all', label: 'Subárea: Todas' },
        { value: 'Locales Nivel 1', label: 'Locales Nivel 1' },
      ];
    }
    return [
      { value: 'all', label: 'Subárea: Todas' },
      { value: 'Lobby y Recepción', label: 'Lobby y Recepción' },
      { value: 'Piso 2 - Apartamentos 201 a 204', label: 'Piso 2 - Apartamentos 201 a 204' },
      { value: 'Quirófanos', label: 'Quirófanos' },
    ];
  });

  readonly dateFilterOptions: readonly SelectOption[] = [
    { value: 'all', label: 'Fecha: Todas' },
    { value: 'Este mes', label: 'Fecha: Este mes' },
    { value: 'Esta semana', label: 'Fecha: Esta semana' },
    { value: 'Hoy', label: 'Fecha: Hoy' },
  ];

  readonly collaboratorFilterOptions: readonly SelectOption[] = [
    { value: 'all', label: 'Responsable: Todos' },
    { value: 'collab-2', label: 'Laura Gómez' },
    { value: 'collab-1', label: 'Carlos Pérez' },
    { value: 'collab-3', label: 'Andrés Ruiz' },
  ];

  readonly statusFilterOptions: readonly SelectOption[] = [
    { value: 'all', label: 'Estado: Todos' },
    { value: 'in_progress', label: 'En curso' },
    { value: 'completed', label: 'Completada' },
    { value: 'pending', label: 'Pendiente' },
    { value: 'stand_by', label: 'En espera' },
    { value: 'overdue', label: 'Vencida' },
  ];

  readonly hasActiveFilters = computed(() => {
    const f = this.activeFilters();
    return (
      f.search.trim() !== '' ||
      f.projectId !== 'all' ||
      f.areaId !== 'all' ||
      f.subareaId !== 'all' ||
      f.collaboratorId !== 'all' ||
      f.status !== 'all' ||
      f.period !== 'all' ||
      !!f.onlyNonCompliant
    );
  });

  constructor(
    service?: AssignmentsService,
    router?: Router,
    permissionService?: PermissionService,
    route?: ActivatedRoute
  ) {
    this.assignmentsService = service ?? inject(AssignmentsService);
    this.router = router ?? inject(Router);

    if (permissionService) {
      this.permissionService = permissionService;
    } else {
      try {
        this.permissionService = inject(PermissionService, { optional: true }) ?? undefined;
      } catch {
        this.permissionService = undefined;
      }
    }

    if (route) {
      this.route = route;
    } else {
      try {
        this.route = inject(ActivatedRoute, { optional: true }) ?? undefined;
      } catch {
        this.route = undefined;
      }
    }

    const roleParam = this.route?.snapshot?.queryParamMap?.get('role');
    if (roleParam === 'employee') {
      this.simulatedRole.set(UserRole.EMPLOYEE);
    } else if (roleParam === 'admin') {
      this.simulatedRole.set(UserRole.TENANT_ADMIN);
    }

    this.kpis = this.assignmentsService.kpis;
    this.filteredAssignments = this.assignmentsService.filteredAssignments;
    this.activeFilters = this.assignmentsService.filters;
  }

  onSearch(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.assignmentsService.setSearch(value);
    this.currentPage.set(1);
  }

  onFilterChange(key: keyof AssignmentFilters, value: string): void {
    this.assignmentsService.setFilter(key, value);
    this.currentPage.set(1);
  }

  onToggleNonComplianceFilter(): void {
    this.assignmentsService.toggleOnlyNonCompliant();
    this.currentPage.set(1);
  }

  resetAllFilters(): void {
    this.assignmentsService.resetFilters();
    this.currentPage.set(1);
  }

  goToPage(page: number): void {
    if (page >= 1 && page <= this.totalPages()) {
      this.currentPage.set(page);
    }
  }

  openCreateModal(): void {
    this.isFormModalOpen.set(true);
  }

  closeCreateModal(): void {
    this.isFormModalOpen.set(false);
  }

  onAssignmentCreated(created: AssignmentItem): void {
    this.router.navigate(['/app/assignments', created.id]);
  }

  formatStatus(status: string): string {
    const map: Record<string, string> = {
      in_progress: 'En curso',
      completed: 'Completada',
      pending: 'Pendiente',
      overdue: 'Vencida',
      stand_by: 'En espera',
      cancelled: 'Cancelada',
    };
    return map[status] || status;
  }

  getStatusBadgeLabel(status: string): string {
    return this.formatStatus(status);
  }
}
