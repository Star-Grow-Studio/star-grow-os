import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { CommonModule, DOCUMENT } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IconComponent } from '@shared/components/icon/icon.component';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';
import { BadgeComponent } from '@shared/components/badge/badge.component';
import { SelectComponent } from '@shared/components/select/select.component';

import { SessionService } from '@core/auth/services/session.service';

import { EmployeesService } from '../../services/employees.service';
import { GroupsService } from '../../services/groups.service';
import type {
  CreateEmployeeDto,
  Employee,
  EmployeeStatus,
  UpdateEmployeeDto,
} from '../../models/employee.model';
import { EMPLOYEE_STATUS_MAP } from '../../models/employee.model';
import { EmployeeFormModalComponent } from '../../components/employee-form-modal/employee-form-modal.component';
import { EmployeeDetailModalComponent } from '../../components/employee-detail-modal/employee-detail-modal.component';
import { ButtonComponent } from '@shared/components/button/button.component';
import { SheetDragDirective } from '@shared/directives/sheet-drag.directive';

/** Chips de estado de la vista móvil (reemplazan las tarjetas de indicadores). */
const STATUS_CHIPS: readonly { readonly value: 'all' | EmployeeStatus; readonly label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'in_field', label: 'En campo' },
  { value: 'active', label: 'Disponibles' },
  { value: 'inactive', label: 'Inactivos' },
];

/** Filtros de la hoja móvil (el estado va en chips y la búsqueda arriba). */
type SheetFilterKey = 'projectId' | 'specialty';

@Component({
  selector: 'sg-employees-list-page',
  standalone: true,
  imports: [SkeletonComponent, SheetDragDirective, ButtonComponent, 
    CommonModule,
    FormsModule,
    IconComponent,
    BadgeComponent,
    SelectComponent,
    EmployeeFormModalComponent,
    EmployeeDetailModalComponent,
  ],
  templateUrl: './employees-list.page.html',
  styleUrl: './employees-list.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closeFilters()' },
})
export class EmployeesListPage {
  readonly employeesService = inject(EmployeesService);
  private readonly session = inject(SessionService);
  protected readonly groups = inject(GroupsService).groups;

  // Modal signals
  readonly isFormModalOpen = signal(false);
  readonly isDetailModalOpen = signal(false);
  readonly employeeToEdit = signal<Employee | null>(null);
  readonly employeeToView = signal<Employee | null>(null);
  readonly employeePendingDelete = signal<Employee | null>(null);

  // --- Móvil: chips de estado y hoja de filtros ------------------------------
  readonly filtersOpen = signal(false);

  readonly statusChips = computed(() => {
    const counts = this.employeesService.statusCounts();
    return STATUS_CHIPS.map((chip) => ({ ...chip, count: counts[chip.value] }));
  });

  readonly activeChips = computed<readonly { key: SheetFilterKey; label: string }[]>(() => {
    const f = this.employeesService.filters();
    const label = (options: readonly { value: string; label: string }[], value: string) =>
      options.find((o) => o.value === value)?.label ?? value;
    const chips: { key: SheetFilterKey; label: string }[] = [];
    if (f.projectId !== 'all') {
      chips.push({ key: 'projectId', label: label(this.employeesService.projectOptions(), f.projectId) });
    }
    if (f.specialty !== 'all') {
      chips.push({ key: 'specialty', label: f.specialty });
    }
    return chips;
  });

  readonly activeFilterCount = computed(() => this.activeChips().length);

  constructor() {
    // Con la hoja de filtros abierta la página de fondo no se desplaza.
    const body = inject(DOCUMENT).body;
    effect(() => {
      body.style.overflow = this.filtersOpen() ? 'hidden' : '';
    });
    inject(DestroyRef).onDestroy(() => (body.style.overflow = ''));

    this.employeesService.load();
  }

  openFilters(): void {
    this.filtersOpen.set(true);
  }

  closeFilters(): void {
    this.filtersOpen.set(false);
  }

  /** Limpia los filtros de la hoja; conserva la búsqueda y el estado. */
  clearSheetFilters(): void {
    this.employeesService.setFilter('projectId', 'all');
    this.employeesService.setFilter('specialty', 'all');
  }

  /** Nadie puede desactivarse a sí mismo. */
  isSelf(id: string): boolean {
    return this.session.user()?.id === id;
  }

  /** Sobre el acceso de otra persona solo se decide si todos sus grupos son de los que uno puede asignar. */
  private canManage(emp: Employee): boolean {
    const assignable = new Set(this.groups().filter((group) => group.assignable).map((group) => group.id));
    return !this.isSelf(emp.id) && emp.groups.every((group) => assignable.has(group.id));
  }

  canChangeGroupsOf(emp: Employee | null): boolean {
    return !!emp && this.employeesService.canChangeGroups() && this.canManage(emp);
  }

  canChangeStatusOf(emp: Employee | null): boolean {
    return !!emp && this.employeesService.canDeactivate() && this.canManage(emp);
  }

  canEdit(emp: Employee | null): boolean {
    return this.employeesService.canEditProfile() || this.canChangeGroupsOf(emp);
  }

  groupNames(emp: Employee): string {
    return emp.groups.map((group) => group.name).join(', ') || 'Sin grupo';
  }

  // Getters desde el servicio
  get employees() {
    return this.employeesService.employees();
  }

  get filteredEmployees() {
    return this.employeesService.filteredEmployees();
  }

  get kpis() {
    return this.employeesService.kpis();
  }

  get filters() {
    return this.employeesService.filters();
  }

  get viewMode() {
    return this.employeesService.viewMode();
  }

  get projectOptions() {
    return this.employeesService.projectOptions();
  }

  get specialtyOptions() {
    return this.employeesService.specialtyOptions();
  }

  get statusOptions() {
    return this.employeesService.statusOptions;
  }

  get hasActiveFilters() {
    return this.employeesService.hasActiveFilters();
  }

  getStatusMeta(status: EmployeeStatus) {
    return EMPLOYEE_STATUS_MAP[status];
  }

  getInitials(name: string): string {
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return (name.slice(0, 2) || 'OP').toUpperCase();
  }

  onSearchInput(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.employeesService.setFilter('search', val);
  }

  clearSearch(): void {
    this.employeesService.setFilter('search', '');
  }

  onFilterChange(key: 'projectId' | 'status' | 'specialty', value: string): void {
    this.employeesService.setFilter(key, value);
  }

  resetFilters(): void {
    this.employeesService.resetFilters();
  }

  setViewMode(mode: 'grid' | 'table'): void {
    this.employeesService.setViewMode(mode);
  }

  // Modales
  openCreateModal(): void {
    this.employeeToEdit.set(null);
    this.isFormModalOpen.set(true);
  }

  openEditModal(emp: Employee): void {
    this.employeeToEdit.set(emp);
    this.isFormModalOpen.set(true);
  }

  closeFormModal(): void {
    this.isFormModalOpen.set(false);
    this.employeeToEdit.set(null);
  }

  handleSaveEmployee(dto: CreateEmployeeDto | UpdateEmployeeDto): void {
    if ('id' in dto) {
      this.employeesService.updateEmployee(dto);
    } else {
      this.employeesService.createEmployee(dto);
    }
    this.closeFormModal();
  }

  openDetailModal(emp: Employee): void {
    this.employeeToView.set(emp);
    this.isDetailModalOpen.set(true);
  }

  closeDetailModal(): void {
    this.isDetailModalOpen.set(false);
    this.employeeToView.set(null);
  }

  handleToggleStatus(payload: { id: string; newStatus: EmployeeStatus }): void {
    this.employeesService.setActive(payload.id, payload.newStatus !== 'inactive');
    this.closeDetailModal();
  }

  requestDelete(emp: Employee): void {
    this.employeePendingDelete.set(emp);
  }

  confirmDelete(): void {
    const target = this.employeePendingDelete();
    if (target) {
      this.employeesService.deleteEmployee(target.id);
      this.employeePendingDelete.set(null);
    }
  }

  cancelDelete(): void {
    this.employeePendingDelete.set(null);
  }
}
