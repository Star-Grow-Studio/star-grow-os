import { describe, it, expect, beforeEach } from 'vitest';
import { AssignmentsService } from './assignments.service';
import { MAX_EVIDENCES_PER_ASSIGNMENT } from '../models/assignment.model';
import { Permission } from '@core/permissions/models/permission.model';
import { UserRole } from '@core/permissions/models/role.model';
import type { PermissionService } from '@core/permissions/services/permission.service';

function makePermissionService(role: UserRole, permissions: readonly Permission[]): PermissionService {
  return {
    hasAnyRole: (roles: readonly UserRole[]) => roles.includes(role),
    hasAllPermissions: (required: readonly Permission[]) =>
      required.every((p) => permissions.includes(p)),
  } as unknown as PermissionService;
}

describe('AssignmentsService', () => {
  let service: AssignmentsService;

  beforeEach(() => {
    service = new AssignmentsService();
  });

  describe('1. Inicialización y métricas (KPIs)', () => {
    it('carga la semilla inicial de asignaciones con trazabilidad de códigos', () => {
      const items = service.assignments();
      expect(items.length).toBeGreaterThanOrEqual(5);

      const codes = items.map((i) => i.code);
      expect(codes).toContain('A-204');
      expect(codes).toContain('A-205');
      expect(codes).toContain('A-219');
      expect(codes).toContain('A-223');
      expect(codes).toContain('A-208');
    });

    it('calcula correctamente los KPIs reactivos', () => {
      const kpis = service.kpis();
      expect(kpis.total).toBe(service.assignments().length);
      expect(kpis.inProgress).toBeGreaterThan(0);
      expect(kpis.completed).toBeGreaterThan(0);
      expect(kpis.pending).toBeGreaterThan(0);
      expect(kpis.projectsCount).toBeGreaterThanOrEqual(3);
    });

    it('obtiene una asignación por ID o por Código', () => {
      const byId = service.getAssignmentById('asg-204');
      expect(byId).toBeDefined();
      expect(byId?.code).toBe('A-204');

      const byCode = service.getAssignmentById('A-204');
      expect(byCode).toBeDefined();
      expect(byCode?.id).toBe('asg-204');
    });
  });

  describe('2. Búsqueda y filtrado reactivo', () => {
    it('filtra por código de asignación (ej. A-204)', () => {
      service.setSearch('A-204');
      const filtered = service.filteredAssignments();
      expect(filtered.length).toBe(1);
      expect(filtered[0].code).toBe('A-204');
    });

    it('filtra por título o palabra clave', () => {
      service.setSearch('cimentación');
      const filtered = service.filteredAssignments();
      expect(filtered.length).toBe(1);
      expect(filtered[0].title).toContain('cimentación');
    });

    it('filtra por estado (ej. completed)', () => {
      service.setFilter('status', 'completed');
      const filtered = service.filteredAssignments();
      expect(filtered.every((a) => a.status === 'completed')).toBe(true);
    });

    it('filtra por proyecto y resetea área/subárea dependientes en cascada', () => {
      service.setFilter('areaId', 'area-101');
      service.setFilter('subareaId', 'Lobby y Recepción');
      expect(service.filters().areaId).toBe('area-101');
      expect(service.filters().subareaId).toBe('Lobby y Recepción');

      // Al cambiar el proyecto, se resetea área y subárea
      service.setFilter('projectId', 'p-2');
      expect(service.filters().projectId).toBe('p-2');
      expect(service.filters().areaId).toBe('all');
      expect(service.filters().subareaId).toBe('all');
    });

    it('permite restablecer todos los filtros con resetFilters()', () => {
      service.setSearch('algo');
      service.setFilter('status', 'pending');
      service.resetFilters();

      expect(service.filters().search).toBe('');
      expect(service.filters().status).toBe('all');
      expect(service.filteredAssignments().length).toBe(service.assignments().length);
    });
  });

  describe('3. Tareas asociadas a una asignación (múltiples tareas)', () => {
    it('asocia una nueva tarea a la asignación y recalcula avance', () => {
      const added = service.addTask({
        assignmentId: 'asg-204',
        title: 'Verificar conexiones a tierra',
        estimatedMinutes: 45,
      });

      expect(added).not.toBeNull();
      expect(added?.title).toBe('Verificar conexiones a tierra');

      const asg = service.getAssignmentById('asg-204');
      expect(asg?.tasks.some((t) => t.title === 'Verificar conexiones a tierra')).toBe(true);
    });

    it('alterna el estado de una tarea y recalcula progreso proporcional', () => {
      const asg = service.getAssignmentById('asg-204');
      expect(asg).toBeDefined();

      const incompleteTask = asg!.tasks.find((t) => !t.completed);
      expect(incompleteTask).toBeDefined();

      service.toggleTask('asg-204', incompleteTask!.id);
      const updated = service.getAssignmentById('asg-204');
      const toggled = updated?.tasks.find((t) => t.id === incompleteTask!.id);
      expect(toggled?.completed).toBe(true);
    });

    it('elimina una tarea asociada de la asignación', () => {
      const asg = service.getAssignmentById('asg-205');
      expect(asg).toBeDefined();
      const firstTaskId = asg!.tasks[0].id;

      const removed = service.removeTask('asg-205', firstTaskId);
      expect(removed).toBe(true);
      const updated = service.getAssignmentById('asg-205');
      expect(updated?.tasks.find((t) => t.id === firstTaskId)).toBeUndefined();
    });
  });

  describe('4. Evidencias de obra y límite estricto de máximo 5 fotos', () => {
    it('agrega una evidencia fotográfica correctamente', () => {
      const result = service.addEvidence({
        assignmentId: 'asg-219',
        fileName: 'FOT-099-Avance.jpg',
        mimeType: 'image/jpeg',
        fileSizeBytes: 1540200,
        url: 'data:image/jpeg;base64,...',
      });

      expect(result.success).toBe(true);
      expect(result.evidence?.fileName).toBe('FOT-099-Avance.jpg');

      const asg = service.getAssignmentById('asg-219');
      expect(asg?.evidences.length).toBe(1);
    });

    it('bloquea la adición si ya se alcanzaron 5 fotografías en la asignación', () => {
      // asg-219 parte con 0 evidencias. Agregar 5 fotos:
      for (let i = 1; i <= 5; i++) {
        service.addEvidence({
          assignmentId: 'asg-219',
          fileName: `FOT-Extra-${i}.jpg`,
          mimeType: 'image/jpeg',
          fileSizeBytes: 1000000,
        });
      }

      const asg = service.getAssignmentById('asg-219');
      expect(asg?.evidences.length).toBe(MAX_EVIDENCES_PER_ASSIGNMENT);

      // Intentar agregar una 6ta foto
      const overflow = service.addEvidence({
        assignmentId: 'asg-219',
        fileName: 'FOT-Overflow.jpg',
        mimeType: 'image/jpeg',
        fileSizeBytes: 1000000,
      });

      expect(overflow.success).toBe(false);
      expect(overflow.message).toContain('límite máximo de 5 fotos');
      expect(service.getAssignmentById('asg-219')?.evidences.length).toBe(5);
    });

    it('permite eliminar una evidencia fotográfica', () => {
      const asg = service.getAssignmentById('asg-204');
      const firstEvidId = asg!.evidences[0].id;

      const removed = service.removeEvidence('asg-204', firstEvidId);
      expect(removed).toBe(true);

      const updated = service.getAssignmentById('asg-204');
      expect(updated?.evidences.find((e) => e.id === firstEvidId)).toBeUndefined();
    });
  });

  describe('5. Mutaciones CRUD de Asignaciones', () => {
    it('crea una nueva asignación correctamente con código secuencial', () => {
      const initialCount = service.assignments().length;
      const created = service.createAssignment({
        projectId: 'p-1',
        collaboratorId: 'collab-2',
        title: 'Verificar impermeabilización de cubiertas',
        description: 'Control de sellado antes de temporada de lluvias.',
        priority: 'Alta',
        dueDateIso: '2026-11-15',
      });

      expect(created.id).toBeDefined();
      expect(created.code).toMatch(/^A-\d+$/);
      expect(created.title).toBe('Verificar impermeabilización de cubiertas');
      expect(created.status).toBe('pending');
      expect(created.tasks.length).toBeGreaterThanOrEqual(1);
      expect(service.assignments().length).toBe(initialCount + 1);
    });

    it('actualiza campos de una asignación existente', () => {
      const updated = service.updateAssignment('asg-204', {
        title: 'Validar planos de instalaciones actualizados',
        priority: 'Media',
      });

      expect(updated).not.toBeNull();
      expect(updated?.title).toBe('Validar planos de instalaciones actualizados');
      expect(updated?.priority).toBe('Media');

      const found = service.assignments().find((a) => a.id === 'asg-204');
      expect(found?.title).toBe('Validar planos de instalaciones actualizados');
    });

    it('elimina una asignación correctamente', () => {
      const initialCount = service.assignments().length;
      const success = service.deleteAssignment('asg-208');
      expect(success).toBe(true);
      expect(service.assignments().length).toBe(initialCount - 1);
      expect(service.assignments().find((a) => a.id === 'asg-208')).toBeUndefined();
    });
  });

  describe('6. Tareas Recurrentes, Plantillas y Segregación de Permisos (Exclusivo Asignador)', () => {
    it('identifica estados activa, inactiva y pendiente de configuración', () => {
      const tasks = service.recurrentTasks();
      const states = tasks.map((t) => service.getRecurrentTaskState(t));

      expect(states).toContain('active');
      expect(states).toContain('inactive');
      expect(states).toContain('pending_config');
    });

    it('permite crear, editar, pausar/activar, duplicar, ejecutar y eliminar al Asignador (TENANT_ADMIN)', () => {
      const assignerPerms = makePermissionService(UserRole.TENANT_ADMIN, [
        Permission.ASSIGNMENT_VIEW,
        Permission.ASSIGNMENT_MANAGE,
      ]);
      const assignerService = new AssignmentsService(undefined, assignerPerms);

      expect(assignerService.canManageRecurrentTasks()).toBe(true);

      const created = assignerService.createRecurrentTask({
        projectId: 'p-1',
        areaId: 'area-101',
        defaultEmployee: 'collab-2',
        title: 'Revisión semanal de barandas',
        description: 'Verificar torque y fijación en pasillos.',
        estimatedMinutes: 40,
        frequency: 'weekly',
        daysOfWeek: [2, 5],
        isActive: true,
      });

      expect(created).not.toBeNull();
      expect(assignerService.getRecurrentTaskState(created!)).toBe('active');

      const paused = assignerService.toggleRecurrentTaskActive(created!.id);
      expect(paused?.isActive).toBe(false);
      expect(assignerService.getRecurrentTaskState(paused!)).toBe('inactive');

      // No genera ejecución mientras está pausada
      expect(assignerService.generateAssignmentsFromRecurrentTask(created!.id)).toBeNull();

      // Reactivar y generar
      const reactivated = assignerService.toggleRecurrentTaskActive(created!.id);
      expect(reactivated?.isActive).toBe(true);
      const execution = assignerService.generateAssignmentsFromRecurrentTask(created!.id);
      expect(execution).not.toBeNull();
      expect(execution?.title).toBe('Revisión semanal de barandas');

      const duplicated = assignerService.duplicateRecurrentTask(created!.id);
      expect(duplicated).not.toBeNull();
      expect(duplicated?.title).toContain('(Copia)');

      expect(assignerService.deleteRecurrentTask(duplicated!.id)).toBe(true);
    });

    it('bloquea operaciones de tareas recurrentes y plantillas para Empleado y Dueño del proyecto', () => {
      const ownerService = new AssignmentsService(
        undefined,
        makePermissionService(UserRole.OWNER, [Permission.ASSIGNMENT_VIEW]),
      );
      const employeeService = new AssignmentsService(
        undefined,
        makePermissionService(UserRole.EMPLOYEE, [Permission.ASSIGNMENT_VIEW]),
      );

      expect(ownerService.canManageRecurrentTasks()).toBe(false);
      expect(employeeService.canManageRecurrentTasks()).toBe(false);

      const dto = {
        projectId: 'p-1',
        areaId: 'area-101',
        defaultEmployee: 'collab-2',
        title: 'Intento no autorizado',
        estimatedMinutes: 30,
        frequency: 'daily' as const,
      };

      expect(ownerService.createRecurrentTask(dto)).toBeNull();
      expect(ownerService.updateRecurrentTask('rec-1', { title: 'Editado' })).toBeNull();
      expect(ownerService.toggleRecurrentTaskActive('rec-1')).toBeNull();
      expect(ownerService.duplicateRecurrentTask('rec-1')).toBeNull();
      expect(ownerService.deleteRecurrentTask('rec-1')).toBe(false);
      expect(ownerService.generateAssignmentsFromRecurrentTask('rec-1')).toBeNull();

      expect(employeeService.createRecurrentTask(dto)).toBeNull();
      expect(employeeService.toggleRecurrentTaskActive('rec-1')).toBeNull();
      expect(employeeService.deleteRecurrentTask('rec-1')).toBe(false);
      expect(employeeService.generateAssignmentsFromRecurrentTask('rec-1')).toBeNull();
    });
  });
});
