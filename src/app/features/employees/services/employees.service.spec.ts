import '@angular/compiler';
import { describe, it, expect, beforeEach } from 'vitest';
import { EmployeesService } from './employees.service';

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

describe('EmployeesService', () => {
  let service: EmployeesService;
  let mockStorage: MockStorageService;
  let mockNotification: MockNotificationService;

  beforeEach(() => {
    mockStorage = new MockStorageService();
    mockNotification = new MockNotificationService();
    service = new EmployeesService(
      mockStorage as any,
      mockNotification as any,
    );
  });

  it('debe inicializarse con los datos semilla', () => {
    expect(service.employees().length).toBeGreaterThan(0);
    expect(service.kpis().total).toBe(service.employees().length);
    expect(service.kpis().inField).toBeGreaterThan(0);
  });

  it('debe filtrar colaboradores por búsqueda de texto (nombre, cargo, especialidad)', () => {
    service.setFilter('search', 'Carlos');
    expect(service.filteredEmployees().every((e) => e.name.includes('Carlos'))).toBe(true);

    service.setFilter('search', 'Electricista');
    expect(service.filteredEmployees().length).toBeGreaterThan(0);
  });

  it('debe filtrar colaboradores por proyecto', () => {
    service.setFilter('projectId', 'p-1');
    expect(service.filteredEmployees().every((e) => e.assignedProjects.some((p) => p.id === 'p-1'))).toBe(true);
  });

  it('debe filtrar colaboradores por estado', () => {
    service.setFilter('status', 'in_field');
    expect(service.filteredEmployees().every((e) => e.status === 'in_field')).toBe(true);
  });

  it('debe registrar un nuevo colaborador', () => {
    const prevCount = service.employees().length;
    const newEmp = service.createEmployee({
      name: 'Mario Rossi',
      email: 'mario.rossi@opera.co',
      phone: '+57 301 222 3344',
      roleTitle: 'Técnico de Redes',
      specialty: 'Plomería y Redes',
      status: 'active',
      projectIds: ['p-1'],
    });

    expect(service.employees().length).toBe(prevCount + 1);
    expect(newEmp.name).toBe('Mario Rossi');
    expect(service.employees()[0].id).toBe(newEmp.id);
  });

  it('debe actualizar los datos de un colaborador existente', () => {
    const target = service.employees()[0];
    service.updateEmployee({
      id: target.id,
      name: 'Carlos Gómez Modificado',
      roleTitle: 'Supervisor General',
    });

    const updated = service.employees().find((e) => e.id === target.id);
    expect(updated?.name).toBe('Carlos Gómez Modificado');
    expect(updated?.roleTitle).toBe('Supervisor General');
  });

  it('debe alternar el estado del colaborador', () => {
    const target = service.employees()[0];
    service.toggleEmployeeStatus(target.id, 'inactive');
    const updated = service.employees().find((e) => e.id === target.id);
    expect(updated?.status).toBe('inactive');
  });

  it('debe eliminar un colaborador', () => {
    const prevCount = service.employees().length;
    const target = service.employees()[0];
    service.deleteEmployee(target.id);
    expect(service.employees().length).toBe(prevCount - 1);
    expect(service.employees().some((e) => e.id === target.id)).toBe(false);
  });
});
