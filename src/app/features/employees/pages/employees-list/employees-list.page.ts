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
import { BadgeComponent } from '@shared/components/badge/badge.component';
import { SelectComponent } from '@shared/components/select/select.component';

import { EmployeesService } from '../../services/employees.service';
import type {
  CreateEmployeeDto,
  Employee,
  EmployeeStatus,
  UpdateEmployeeDto,
} from '../../models/employee.model';
import { EMPLOYEE_STATUS_MAP } from '../../models/employee.model';
import { EmployeeFormModalComponent } from '../../components/employee-form-modal/employee-form-modal.component';
import { EmployeeDetailModalComponent } from '../../components/employee-detail-modal/employee-detail-modal.component';

@Component({
  selector: 'sg-employees-list-page',
  standalone: true,
  imports: [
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
})
export class EmployeesListPage {
  readonly employeesService: EmployeesService;

  // Modal signals
  readonly isFormModalOpen = signal(false);
  readonly isDetailModalOpen = signal(false);
  readonly employeeToEdit = signal<Employee | null>(null);
  readonly employeeToView = signal<Employee | null>(null);
  readonly employeePendingDelete = signal<Employee | null>(null);

  constructor(employeesService?: EmployeesService) {
    if (employeesService) {
      this.employeesService = employeesService;
    } else {
      try {
        this.employeesService = inject(EmployeesService);
      } catch {
        this.employeesService = new EmployeesService();
      }
    }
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
    this.employeesService.toggleEmployeeStatus(payload.id, payload.newStatus);
    const updated = this.employeesService.employees().find((e) => e.id === payload.id);
    if (updated && this.employeeToView()?.id === payload.id) {
      this.employeeToView.set(updated);
    }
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
