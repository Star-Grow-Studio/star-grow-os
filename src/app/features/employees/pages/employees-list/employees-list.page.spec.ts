import '@angular/compiler';
import { describe, it, expect, beforeEach } from 'vitest';
import { EmployeesListPage } from './employees-list.page';
import { EmployeesService } from '../../services/employees.service';

class MockStorageService {
  private data: Record<string, unknown> = {};
  read<T>(key: string): T | null {
    return (this.data[key] as T) ?? null;
  }
  write<T>(key: string, value: T): void {
    this.data[key] = value;
  }
}

class MockNotificationService {
  success(): void {}
  error(): void {}
  warning(): void {}
}

describe('EmployeesListPage', () => {
  let service: EmployeesService;
  let page: EmployeesListPage;

  beforeEach(() => {
    service = new EmployeesService(
      new MockStorageService() as any,
      new MockNotificationService() as any,
    );
    page = new EmployeesListPage(service);
  });

  it('debe inicializarse con opciones de filtro y listado de colaboradores', () => {
    expect(page.filteredEmployees.length).toBeGreaterThan(0);
    expect(page.projectOptions.length).toBeGreaterThan(1);
    expect(page.specialtyOptions.length).toBeGreaterThan(1);
    expect(page.viewMode).toBe('grid');
  });

  it('debe cambiar de modo de vista entre grid y table', () => {
    expect(page.viewMode).toBe('grid');
    page.setViewMode('table');
    expect(page.viewMode).toBe('table');
  });

  it('debe abrir y cerrar modal de nuevo colaborador', () => {
    expect(page.isFormModalOpen()).toBe(false);
    page.openCreateModal();
    expect(page.isFormModalOpen()).toBe(true);
    expect(page.employeeToEdit()).toBeNull();
    page.closeFormModal();
    expect(page.isFormModalOpen()).toBe(false);
  });

  it('debe abrir modal para editar colaborador existente', () => {
    const target = page.filteredEmployees[0];
    page.openEditModal(target);
    expect(page.isFormModalOpen()).toBe(true);
    expect(page.employeeToEdit()?.id).toBe(target.id);
  });

  it('debe abrir y cerrar modal de detalle', () => {
    const target = page.filteredEmployees[0];
    expect(page.isDetailModalOpen()).toBe(false);
    page.openDetailModal(target);
    expect(page.isDetailModalOpen()).toBe(true);
    expect(page.employeeToView()?.id).toBe(target.id);
    page.closeDetailModal();
    expect(page.isDetailModalOpen()).toBe(false);
  });

  it('debe gestionar confirmación de eliminación de colaborador', () => {
    const target = page.filteredEmployees[0];
    page.requestDelete(target);
    expect(page.employeePendingDelete()?.id).toBe(target.id);
    page.confirmDelete();
    expect(page.employeePendingDelete()).toBeNull();
    expect(page.filteredEmployees.some((e) => e.id === target.id)).toBe(false);
  });
});
