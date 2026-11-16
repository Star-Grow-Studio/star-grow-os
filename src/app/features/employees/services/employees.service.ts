import { Injectable, computed, inject, signal } from '@angular/core';
import { StorageService } from '@core/storage/services/storage.service';
import { NotificationService } from '@core/notifications/services/notification.service';
import type { SelectOption } from '@shared/components/select/select.component';

import type {
  CreateEmployeeDto,
  Employee,
  EmployeeFilters,
  EmployeeStatus,
  UpdateEmployeeDto,
} from '../models/employee.model';
import { EMPLOYEE_STATUS_MAP } from '../models/employee.model';
import { INITIAL_EMPLOYEES_SEED } from '../models/employees-seed.data';

const STORAGE_KEY = 'opera_employees_dataset_v1';

@Injectable({
  providedIn: 'root',
})
export class EmployeesService {
  private readonly storageService: StorageService;
  private readonly notificationService: NotificationService;

  readonly employees = signal<readonly Employee[]>([]);
  readonly filters = signal<EmployeeFilters>({
    search: '',
    projectId: 'all',
    status: 'all',
    specialty: 'all',
  });
  readonly viewMode = signal<'grid' | 'table'>('grid');
  readonly selectedEmployeeId = signal<string | null>(null);

  constructor(
    storageService?: StorageService,
    notificationService?: NotificationService,
  ) {
    if (storageService) {
      this.storageService = storageService;
    } else {
      try {
        this.storageService = inject(StorageService);
      } catch {
        this.storageService = {
          read: () => null,
          write: () => {},
        } as unknown as StorageService;
      }
    }

    if (notificationService) {
      this.notificationService = notificationService;
    } else {
      try {
        this.notificationService = inject(NotificationService);
      } catch {
        this.notificationService = {
          success: () => {},
          error: () => {},
          warning: () => {},
        } as unknown as NotificationService;
      }
    }

    this.loadInitialData();
  }

  private loadInitialData(): void {
    const saved = this.storageService.read<Employee[]>(STORAGE_KEY);
    if (saved && Array.isArray(saved) && saved.length > 0) {
      this.employees.set(saved);
    } else {
      this.employees.set(INITIAL_EMPLOYEES_SEED);
      this.storageService.write(STORAGE_KEY, INITIAL_EMPLOYEES_SEED);
    }
  }

  private persist(data: readonly Employee[]): void {
    this.employees.set(data);
    this.storageService.write(STORAGE_KEY, data);
  }

  // KPIs
  readonly kpis = computed(() => {
    const list = this.employees();
    const total = list.length;
    const inField = list.filter((e) => e.status === 'in_field').length;
    const available = list.filter((e) => e.status === 'active').length;
    const inactive = list.filter((e) => e.status === 'inactive').length;
    const totalAssignments = list.reduce((sum, e) => sum + e.activeAssignmentsCount, 0);

    const avgPerformance =
      total > 0
        ? Math.round(list.reduce((sum, e) => sum + e.completionRate, 0) / total)
        : 100;

    return {
      total,
      inField,
      available,
      inactive,
      totalAssignments,
      avgPerformance,
    };
  });

  // Opciones de filtros
  readonly projectOptions = computed<readonly SelectOption[]>(() => {
    const map = new Map<string, string>();
    for (const emp of this.employees()) {
      for (const proj of emp.assignedProjects) {
        map.set(proj.id, proj.name);
      }
    }
    const options: SelectOption[] = [{ value: 'all', label: 'Todos los proyectos' }];
    for (const [id, name] of map.entries()) {
      options.push({ value: id, label: name });
    }
    return options;
  });

  readonly specialtyOptions = computed<readonly SelectOption[]>(() => {
    const set = new Set<string>();
    for (const emp of this.employees()) {
      if (emp.specialty) set.add(emp.specialty);
    }
    const options: SelectOption[] = [{ value: 'all', label: 'Todas las especialidades' }];
    for (const spec of Array.from(set).sort()) {
      options.push({ value: spec, label: spec });
    }
    return options;
  });

  readonly statusOptions: readonly SelectOption[] = [
    { value: 'all', label: 'Todos los estados' },
    { value: 'in_field', label: 'En campo' },
    { value: 'active', label: 'Disponible' },
    { value: 'inactive', label: 'Inactivo / Licencia' },
  ];

  // Filtros aplicados
  readonly filteredEmployees = computed<readonly Employee[]>(() => {
    const list = this.employees();
    const { search, projectId, status, specialty } = this.filters();
    const q = search.trim().toLowerCase();

    return list.filter((emp) => {
      // Búsqueda por texto
      if (q) {
        const matchesName = emp.name.toLowerCase().includes(q);
        const matchesEmail = emp.email.toLowerCase().includes(q);
        const matchesRole = emp.roleTitle.toLowerCase().includes(q);
        const matchesSpecialty = emp.specialty.toLowerCase().includes(q);
        const matchesPhone = emp.phone.toLowerCase().includes(q);
        const matchesProject = emp.assignedProjects.some((p) =>
          p.name.toLowerCase().includes(q),
        );
        if (
          !matchesName &&
          !matchesEmail &&
          !matchesRole &&
          !matchesSpecialty &&
          !matchesPhone &&
          !matchesProject
        ) {
          return false;
        }
      }

      // Filtro de Proyecto
      if (projectId !== 'all') {
        const hasProject = emp.assignedProjects.some((p) => p.id === projectId);
        if (!hasProject) return false;
      }

      // Filtro de Estado
      if (status !== 'all' && emp.status !== status) {
        return false;
      }

      // Filtro de Especialidad
      if (specialty !== 'all' && emp.specialty !== specialty) {
        return false;
      }

      return true;
    });
  });

  readonly selectedEmployee = computed<Employee | null>(() => {
    const id = this.selectedEmployeeId();
    if (!id) return null;
    return this.employees().find((e) => e.id === id) ?? null;
  });

  readonly hasActiveFilters = computed(() => {
    const f = this.filters();
    return f.search !== '' || f.projectId !== 'all' || f.status !== 'all' || f.specialty !== 'all';
  });

  // Acciones
  setFilter(key: keyof EmployeeFilters, value: string): void {
    this.filters.update((f) => ({ ...f, [key]: value }));
  }

  resetFilters(): void {
    this.filters.set({
      search: '',
      projectId: 'all',
      status: 'all',
      specialty: 'all',
    });
  }

  setViewMode(mode: 'grid' | 'table'): void {
    this.viewMode.set(mode);
  }

  selectEmployee(id: string | null): void {
    this.selectedEmployeeId.set(id);
  }

  createEmployee(dto: CreateEmployeeDto): Employee {
    const newId = `emp-${Date.now().toString().slice(-4)}`;
    const projectsMap: Record<string, { name: string; code: string }> = {
      'p-1': { name: 'Conjunto Residencial Nuvolí 53', code: 'NUV-53' },
      'p-2': { name: 'Centro Empresarial Connecta', code: 'CON-02' },
      'p-3': { name: 'Torre Médica Sanitas', code: 'TMS-10' },
    };

    const assignedProjects = dto.projectIds.map((pid) => ({
      id: pid,
      name: projectsMap[pid]?.name ?? 'Proyecto de Obra',
      code: projectsMap[pid]?.code ?? 'PRJ',
    }));

    const newEmp: Employee = {
      id: newId,
      tenantId: 'tenant-opera-01',
      name: dto.name.trim(),
      email: dto.email.trim().toLowerCase(),
      phone: dto.phone.trim(),
      roleTitle: dto.roleTitle.trim(),
      specialty: dto.specialty.trim(),
      status: dto.status,
      assignedProjects,
      activeAssignmentsCount: 0,
      completedAssignmentsCount: 0,
      completionRate: 100,
      joinedAt: new Date().toISOString(),
      lastActiveAt: new Date().toISOString(),
    };

    this.persist([newEmp, ...this.employees()]);
    this.notificationService.success(
      `Colaborador ${newEmp.name} registrado con éxito en el sistema.`,
    );
    return newEmp;
  }

  updateEmployee(dto: UpdateEmployeeDto): void {
    const current = this.employees();
    const idx = current.findIndex((e) => e.id === dto.id);
    if (idx === -1) return;

    const existing = current[idx];
    const projectsMap: Record<string, { name: string; code: string }> = {
      'p-1': { name: 'Conjunto Residencial Nuvolí 53', code: 'NUV-53' },
      'p-2': { name: 'Centro Empresarial Connecta', code: 'CON-02' },
      'p-3': { name: 'Torre Médica Sanitas', code: 'TMS-10' },
    };

    const updatedProjects = dto.projectIds
      ? dto.projectIds.map((pid) => ({
          id: pid,
          name: projectsMap[pid]?.name ?? 'Proyecto de Obra',
          code: projectsMap[pid]?.code ?? 'PRJ',
        }))
      : existing.assignedProjects;

    const updated: Employee = {
      ...existing,
      name: dto.name !== undefined ? dto.name.trim() : existing.name,
      email: dto.email !== undefined ? dto.email.trim().toLowerCase() : existing.email,
      phone: dto.phone !== undefined ? dto.phone.trim() : existing.phone,
      roleTitle: dto.roleTitle !== undefined ? dto.roleTitle.trim() : existing.roleTitle,
      specialty: dto.specialty !== undefined ? dto.specialty.trim() : existing.specialty,
      status: dto.status !== undefined ? dto.status : existing.status,
      assignedProjects: updatedProjects,
      lastActiveAt: new Date().toISOString(),
    };

    const next = [...current];
    next[idx] = updated;
    this.persist(next);
    this.notificationService.success(`Datos del colaborador ${updated.name} actualizados.`);
  }

  deleteEmployee(id: string): void {
    const current = this.employees();
    const target = current.find((e) => e.id === id);
    if (!target) return;

    const next = current.filter((e) => e.id !== id);
    this.persist(next);
    if (this.selectedEmployeeId() === id) {
      this.selectedEmployeeId.set(null);
    }
    this.notificationService.success(`Colaborador ${target.name} eliminado.`);
  }

  toggleEmployeeStatus(id: string, newStatus: EmployeeStatus): void {
    const current = this.employees();
    const idx = current.findIndex((e) => e.id === id);
    if (idx === -1) return;

    const updated = {
      ...current[idx],
      status: newStatus,
      lastActiveAt: new Date().toISOString(),
    };
    const next = [...current];
    next[idx] = updated;
    this.persist(next);
    this.notificationService.success(
      `Estado de ${updated.name} actualizado a ${EMPLOYEE_STATUS_MAP[newStatus].label}.`,
    );
  }
}
