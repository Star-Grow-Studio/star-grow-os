import { describe, expect, it } from 'vitest';
import { ProjectsService } from './projects.service';
import {
  applyAddProjectPhotos,
  applyAddProjectTasks,
  applyDeleteProjectPhoto,
  applyDeleteProjectTask,
  applySaveProjectTeam,
  applyUpdateProjectTaskStatus,
} from '../utils/project-mutations.util';

describe('ProjectsService & project-mutations', () => {
  it('agrega múltiples tareas a un proyecto vacío y actualiza contadores, progreso, equipo y actividad', () => {
    const service = new ProjectsService();
    let createdCount = 0;
    let firstDueDate = '';

    service.mutateProject('p-2', (project) => {
      const result = applyAddProjectTasks(project, [
        {
          name: 'Inspeccionar cimentación',
          assignee: 'Laura Gómez',
          dueDateIso: '2026-11-18',
          status: 'completed',
          areaId: 'area-201',
          areaName: 'Plaza Central',
          priority: 'high',
        },
        {
          name: 'Verificar planos eléctricos',
          assignee: 'Carlos Pérez',
          dueDateIso: '2026-11-20',
          status: 'pending',
          priority: 'medium',
        },
      ]);
      createdCount = result.created.length;
      firstDueDate = result.created[0].dueDate;
      return result.project;
    });

    expect(createdCount).toBe(2);
    expect(firstDueDate).toBe('18 Nov');

    const project = service.getProjectById('p-2');
    expect(project).toBeDefined();
    expect(project!.tasks).toHaveLength(2);
    expect(project!.tasksTotal).toBe(2);
    expect(project!.tasksCompleted).toBe(1);
    expect(project!.tasksPending).toBe(1);
    expect(project!.tasksInProgress).toBe(0);
    expect(project!.progress).toBe(50);
    expect(project!.team?.map((m) => m.name)).toContain('Laura Gómez');
    expect(project!.activities?.[0].type).toBe('assignment');
  });

  it('actualiza el estado de una tarea y recalcula el progreso', () => {
    const service = new ProjectsService();
    let taskId = '';

    service.mutateProject('p-2', (project) => {
      const result = applyAddProjectTasks(project, [
        {
          name: 'Aprobar muestra de acabados',
          assignee: 'Andrés Ruiz',
          dueDateIso: '2026-11-15',
          status: 'pending',
        },
      ]);
      taskId = result.created[0].id;
      return result.project;
    });

    service.mutateProject('p-2', (project) =>
      applyUpdateProjectTaskStatus(project, taskId, 'in_progress'),
    );
    expect(service.getProjectById('p-2')?.tasksInProgress).toBe(1);
    expect(service.getProjectById('p-2')?.progress).toBe(0);

    service.mutateProject('p-2', (project) =>
      applyUpdateProjectTaskStatus(project, taskId, 'completed'),
    );
    const updated = service.getProjectById('p-2');
    expect(updated?.tasksCompleted).toBe(1);
    expect(updated?.progress).toBe(100);
    expect(updated?.activities?.[0].type).toBe('task_completed');
  });

  it('elimina una tarea y recalcula los totales correctamente', () => {
    const service = new ProjectsService();
    let taskId = '';

    service.mutateProject('p-2', (project) => {
      const result = applyAddProjectTasks(project, [
        {
          name: 'Tarea temporal',
          assignee: 'Laura Gómez',
          dueDateIso: '2026-11-15',
          status: 'pending',
        },
      ]);
      taskId = result.created[0].id;
      return result.project;
    });

    service.mutateProject('p-2', (project) => applyDeleteProjectTask(project, taskId));
    const updated = service.getProjectById('p-2');
    expect(updated?.tasks).toHaveLength(0);
    expect(updated?.tasksTotal).toBe(0);
    expect(updated?.progress).toBe(0);
  });

  it('agrega fotografías con códigos secuenciales y permite eliminarlas', () => {
    const service = new ProjectsService();
    let addedCodes: string[] = [];
    let firstId = '';

    service.mutateProject('p-2', (project) => {
      const result = applyAddProjectPhotos(project, [
        {
          area: 'Acceso principal',
          imageUrl: 'data:image/jpeg;base64,abc',
          caption: 'Avance de fachada',
        },
        {
          area: 'Nivel 1',
          imageUrl: 'data:image/jpeg;base64,def',
        },
      ]);
      addedCodes = result.created.map((p) => p.code);
      firstId = result.created[0].id;
      return result.project;
    });

    expect(addedCodes).toEqual(['FOT-001', 'FOT-002']);

    const project = service.getProjectById('p-2');
    expect(project?.photos).toHaveLength(2);
    expect(project?.activities?.[0].type).toBe('photo');

    service.mutateProject('p-2', (p) => applyDeleteProjectPhoto(p, firstId));
    expect(service.getProjectById('p-2')?.photos).toHaveLength(1);

    let nextCode = '';
    service.mutateProject('p-1', (p) => {
      const result = applyAddProjectPhotos(p, [
        {
          area: 'Torre Residencial A',
          imageUrl: 'data:image/jpeg;base64,ghi',
        },
      ]);
      nextCode = result.created[0].code;
      return result.project;
    });
    expect(nextCode).toBe('FOT-025');
  });

  it('asigna y actualiza integrantes del equipo preservando conteos de tareas y registrando actividad', () => {
    const service = new ProjectsService();

    service.mutateProject('p-2', (project) =>
      applyAddProjectTasks(project, [
        {
          name: 'Revisar estructura',
          assignee: 'Laura Gómez',
          dueDateIso: '2026-11-18',
          status: 'pending',
        },
      ]).project,
    );

    let savedTeamCount = 0;
    let firstTaskCount = 0;
    let thirdInitials = '';

    service.mutateProject('p-2', (project) => {
      const result = applySaveProjectTeam(project, [
        { name: 'Laura Gómez', role: 'Coordinación técnica' },
        { name: 'Carlos Pérez', role: 'Responsable del proyecto' },
        { name: 'Juliana Rojas', role: 'Seguridad y SST' },
      ]);
      savedTeamCount = result.saved.length;
      firstTaskCount = result.saved[0].taskCount;
      thirdInitials = result.saved[2].initials;
      return result.project;
    });

    expect(savedTeamCount).toBe(3);
    expect(firstTaskCount).toBe(1);
    expect(thirdInitials).toBe('JR');

    const project = service.getProjectById('p-2');
    expect(project?.team).toHaveLength(3);
    expect(project?.activities?.[0].type).toBe('assignment');
  });
});
