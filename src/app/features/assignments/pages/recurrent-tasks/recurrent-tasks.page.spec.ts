import '@angular/compiler';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { Router } from '@angular/router';

import { Permission } from '@core/permissions/models/permission.model';
import { UserRole } from '@core/permissions/models/role.model';
import type { PermissionService } from '@core/permissions/services/permission.service';
import { AssignmentsService } from '../../services/assignments.service';
import { RecurrentTasksPage } from './recurrent-tasks.page';

function makePermissionService(
  role: UserRole,
  permissions: readonly Permission[],
): PermissionService {
  return {
    hasAnyRole: (roles: readonly UserRole[]) => roles.includes(role),
    hasAllPermissions: (required: readonly Permission[]) =>
      required.every((p) => permissions.includes(p)),
  } as unknown as PermissionService;
}

describe('RecurrentTasksPage', () => {
  let service: AssignmentsService;
  let mockRouter: Router;
  let page: RecurrentTasksPage;

  beforeEach(() => {
    service = new AssignmentsService(
      undefined,
      makePermissionService(UserRole.TENANT_ADMIN, [
        Permission.ASSIGNMENT_VIEW,
        Permission.ASSIGNMENT_MANAGE,
      ]),
    );
    mockRouter = {
      navigate: vi.fn(),
    } as unknown as Router;
    page = new RecurrentTasksPage(service, mockRouter);
  });

  it('autoriza el acceso al rol Asignador y bloquea a Empleado y Dueño del proyecto', () => {
    expect(page.canManage()).toBe(true);

    const ownerService = new AssignmentsService(
      undefined,
      makePermissionService(UserRole.OWNER, [Permission.ASSIGNMENT_VIEW]),
    );
    const ownerPage = new RecurrentTasksPage(ownerService, mockRouter);
    expect(ownerPage.canManage()).toBe(false);

    const employeeService = new AssignmentsService(
      undefined,
      makePermissionService(UserRole.EMPLOYEE, [Permission.ASSIGNMENT_VIEW]),
    );
    const employeePage = new RecurrentTasksPage(employeeService, mockRouter);
    expect(employeePage.canManage()).toBe(false);
  });

  it('calcula métricas de resumen (activas, inactivas y pendientes de configuración)', () => {
    const summary = page.summary();
    expect(summary.total).toBeGreaterThanOrEqual(5);
    expect(summary.active).toBeGreaterThanOrEqual(3);
    expect(summary.inactive).toBeGreaterThanOrEqual(1);
    expect(summary.pendingConfig).toBeGreaterThanOrEqual(1);
  });

  it('filtra tareas por estado, frecuencia y búsqueda insensible a tildes', () => {
    page.toggleSummaryStatusFilter('inactive');
    expect(page.filteredTasks().every((t) => page.getTaskState(t) === 'inactive')).toBe(true);

    page.resetFilters();
    page.searchTerm.set('hidraulicas');
    expect(page.filteredTasks().length).toBe(1);
    expect(page.filteredTasks()[0].title).toContain('bombas hidráulicas');
  });

  it('permite abrir el modal desde una plantilla, activar/pausar, duplicar y eliminar', () => {
    const activeTask = page.filteredTasks().find((t) => page.getTaskState(t) === 'active')!;
    page.onToggleTaskStatus(activeTask);
    expect(service.recurrentTasks().find((t) => t.id === activeTask.id)?.isActive).toBe(false);

    const beforeCount = service.recurrentTasks().length;
    page.onDuplicateTask(activeTask);
    expect(service.recurrentTasks().length).toBe(beforeCount + 1);

    const duplicated = service.recurrentTasks()[0];
    page.requestDelete(duplicated);
    expect(page.taskPendingDelete()?.id).toBe(duplicated.id);
    page.confirmDelete();
    expect(page.taskPendingDelete()).toBeNull();
    expect(service.recurrentTasks().length).toBe(beforeCount);
  });

  it('genera ejecución diaria de una tarea activa y navega al detalle', () => {
    const activeTask = service.recurrentTasks().find((t) => service.getRecurrentTaskState(t) === 'active')!;
    page.onGenerateExecution(activeTask);
    expect(mockRouter.navigate).toHaveBeenCalled();
  });
});
