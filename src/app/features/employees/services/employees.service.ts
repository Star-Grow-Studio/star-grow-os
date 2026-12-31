import { Injectable, computed, inject, signal } from '@angular/core';
import { concat, finalize, toArray } from 'rxjs';
import type { Observable } from 'rxjs';

import { ApiService } from '@core/http/api.service';
import { NotificationService } from '@core/notifications/services/notification.service';
import { PermissionService } from '@core/permissions/services/permission.service';
import type { SelectOption } from '@shared/components/select/select.component';

import type {
  CreateEmployeeDto,
  Employee,
  EmployeeFilters,
  EmployeeStatus,
  UpdateEmployeeDto,
} from '../models/employee.model';
import { GroupsService } from './groups.service';

interface Collaborator {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly phone: string | null;
  readonly jobTitle: string | null;
  readonly specialty: string | null;
  readonly avatarUrl: string | null;
  readonly status: 'active' | 'inactive';
  readonly joinedAt: string;
  readonly lastActiveAt: string | null;
  readonly groups: Employee['groups'];
  readonly projects: Employee['assignedProjects'];
  readonly workProjects?: Employee['workProjects'];
  readonly seesAllProjects?: boolean;
  readonly active: number;
  readonly inProgress: number;
  readonly completed: number;
  readonly total: number;
}

const NO_SPECIALTY = 'Sin especialidad';

function toEmployee(c: Collaborator): Employee {
  return {
    id: c.id,
    name: c.name || c.email,
    email: c.email,
    phone: c.phone ?? '',
    jobTitle: c.jobTitle ?? '',
    roleTitle: c.jobTitle || 'Sin cargo',
    groups: c.groups,
    specialty: c.specialty || NO_SPECIALTY,
    // «En campo» sale de tener una labor en curso; no se marca a mano.
    status: c.status === 'inactive' ? 'inactive' : c.inProgress > 0 ? 'in_field' : 'active',
    assignedProjects: c.projects,
    workProjects: c.workProjects ?? [],
    seesAllProjects: c.seesAllProjects ?? false,
    activeAssignmentsCount: c.active,
    completedAssignmentsCount: c.completed,
    totalAssignmentsCount: c.total,
    completionRate: c.total ? Math.round((c.completed / c.total) * 100) : 0,
    avatarUrl: c.avatarUrl ?? undefined,
    joinedAt: c.joinedAt,
    lastActiveAt: c.lastActiveAt,
  };
}

@Injectable({
  providedIn: 'root',
})
export class EmployeesService {
  private readonly api = inject(ApiService);
  private readonly notifications = inject(NotificationService);
  private readonly permissions = inject(PermissionService);
  private readonly groups = inject(GroupsService);

  // Qué puede hacer aquí quien tiene la sesión.
  readonly canInvite = computed(() => this.permissions.hasBackendPermission('users:create'));
  readonly canDeactivate = computed(() => this.permissions.hasBackendPermission('users:update'));
  readonly canEditProfile = computed(() => this.permissions.hasBackendPermission('employees:manage'));
  readonly canChangeGroups = computed(() => this.permissions.hasBackendPermission('users:assign-role'));

  readonly employees = signal<readonly Employee[]>([]);
  /** Hasta la primera respuesta; las recargas conservan lo que ya se ve. */
  readonly loading = signal(true);
  readonly filters = signal<EmployeeFilters>({
    search: '',
    projectId: 'all',
    status: 'all',
    specialty: 'all',
  });
  readonly viewMode = signal<'grid' | 'table'>('grid');
  readonly selectedEmployeeId = signal<string | null>(null);
  /** Proyectos que se pueden elegir al editar. */
  readonly projects = signal<Employee['assignedProjects']>([]);

  load(): void {
    this.api
      .get<Collaborator[]>('/collaborators')
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe((list) => this.employees.set(list.map(toEmployee)));
    this.groups.load().subscribe({ error: () => undefined });
    if (!this.canEditProfile() || !this.permissions.hasBackendPermission('projects:read')) return;
    this.api
      .get<{ items: Employee['assignedProjects'] }>('/projects', { params: { limit: 100 } })
      .subscribe(({ items }) => this.projects.set(items.map(({ id, name, code }) => ({ id, name, code }))));
  }

  // KPIs
  readonly kpis = computed(() => {
    const list = this.employees();
    const total = list.length;
    const inField = list.filter((e) => e.status === 'in_field').length;
    const available = list.filter((e) => e.status === 'active').length;
    const inactive = list.filter((e) => e.status === 'inactive').length;
    const totalAssignments = list.reduce((sum, e) => sum + e.activeAssignmentsCount, 0);

    const assigned = list.reduce((sum, e) => sum + e.totalAssignmentsCount, 0);
    const completed = list.reduce((sum, e) => sum + e.completedAssignmentsCount, 0);
    const completedRate = assigned ? Math.round((100 * completed) / assigned) : 0;

    return {
      total,
      inField,
      available,
      inactive,
      totalAssignments,
      assigned,
      completed,
      completedRate,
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
  readonly filteredEmployees = computed<readonly Employee[]>(() =>
    this.applyFilters(this.employees(), this.filters()),
  );

  /** Conteo por estado con los demás filtros aplicados (chips de la vista móvil). */
  readonly statusCounts = computed<Record<'all' | EmployeeStatus, number>>(() => {
    const base = this.applyFilters(this.employees(), { ...this.filters(), status: 'all' });
    const count = (status: EmployeeStatus) => base.filter((e) => e.status === status).length;
    return { all: base.length, in_field: count('in_field'), active: count('active'), inactive: count('inactive') };
  });

  private applyFilters(list: readonly Employee[], filters: EmployeeFilters): readonly Employee[] {
    const { search, projectId, status, specialty } = filters;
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
  }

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

  createEmployee({ email, groupIds }: CreateEmployeeDto): void {
    this.run(this.api.post<{ emailSent: boolean }>('/users/invitations', { email, groupIds }), ({ emailSent }) =>
      emailSent
        ? `Invitación enviada a ${email}. Síguela en Invitaciones.`
        : `Invitación de ${email} creada, pero sin correo. Copia su enlace en Invitaciones y envíaselo.`,
    );
  }

  updateEmployee({ id, profile, groupIds }: UpdateEmployeeDto): void {
    const requests: Observable<unknown>[] = [];
    if (profile) {
      const specialty = profile.specialty === NO_SPECIALTY ? '' : profile.specialty;
      requests.push(this.api.patch(`/collaborators/${id}`, { ...profile, specialty }));
    }
    if (groupIds) requests.push(this.api.put(`/users/${id}/groups`, { groupIds }));
    if (requests.length) this.run(concat(...requests).pipe(toArray()), 'Datos del usuario actualizados.');
  }

  /** Desactivar conserva su historial; solo le quita el acceso. */
  deleteEmployee(id: string): void {
    this.setActive(id, false);
  }

  setActive(id: string, active: boolean): void {
    this.run(
      this.api.post(`/users/${id}/${active ? 'reactivate' : 'deactivate'}`),
      active ? 'Usuario reactivado.' : 'Usuario desactivado.',
    );
  }

  /** Los errores los avisa el interceptor; al terminar bien se recarga la lista. */
  private run<T>(request: Observable<T>, success: string | ((result: T) => string)): void {
    request.subscribe({
      next: (result) => {
        this.notifications.success(typeof success === 'string' ? success : success(result));
        this.load();
      },
      // Pudo guardarse una parte: se muestra lo que quedó.
      error: () => this.load(),
    });
  }
}
