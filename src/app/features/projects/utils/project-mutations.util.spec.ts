import { describe, expect, it } from 'vitest';

import type { ProjectItem } from '../models/project.model';
import {
  applyPhotosUploadedActivity,
  applyAddProjectTasks,
  applyDeleteProjectTask,
  applySaveProjectTeam,
  applyUpdateProjectTaskStatus,
} from './project-mutations.util';

const EMPTY: ProjectItem = {
  id: 'p-x',
  code: 'P-1',
  name: 'Proyecto',
  client: 'Cliente',
  owner: 'Responsable',
  status: 'in_progress',
  progress: 0,
  startDate: '2026-10-02',
  endDate: '2026-11-30',
  tasks: [],
  photos: [],
  team: [],
  activities: [],
};

describe('project-mutations', () => {
  it('agrega múltiples tareas a un proyecto vacío y actualiza contadores, progreso, equipo y actividad', () => {
    const result = applyAddProjectTasks(EMPTY, [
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

    expect(result.created).toHaveLength(2);
    expect(result.created[0].dueDate).toBe('18 Nov');

    const project = result.project;
    expect(project.tasks).toHaveLength(2);
    expect(project.tasksTotal).toBe(2);
    expect(project.tasksCompleted).toBe(1);
    expect(project.tasksPending).toBe(1);
    expect(project.tasksInProgress).toBe(0);
    expect(project.progress).toBe(50);
    expect(project.team?.map((m) => m.name)).toContain('Laura Gómez');
    expect(project.activities?.[0].type).toBe('assignment');
  });

  it('actualiza el estado de una tarea y recalcula el progreso', () => {
    const added = applyAddProjectTasks(EMPTY, [
      { name: 'Aprobar muestra de acabados', assignee: 'Andrés Ruiz', dueDateIso: '2026-11-15', status: 'pending' },
    ]);
    const taskId = added.created[0].id;

    const inProgress = applyUpdateProjectTaskStatus(added.project, taskId, 'in_progress');
    expect(inProgress.tasksInProgress).toBe(1);
    expect(inProgress.progress).toBe(0);

    const completed = applyUpdateProjectTaskStatus(inProgress, taskId, 'completed');
    expect(completed.tasksCompleted).toBe(1);
    expect(completed.progress).toBe(100);
    expect(completed.activities?.[0].type).toBe('task_completed');
  });

  it('elimina una tarea y recalcula los totales correctamente', () => {
    const added = applyAddProjectTasks(EMPTY, [
      { name: 'Tarea temporal', assignee: 'Laura Gómez', dueDateIso: '2026-11-15', status: 'pending' },
    ]);

    const removed = applyDeleteProjectTask(added.project, added.created[0].id);
    expect(removed.tasks).toHaveLength(0);
    expect(removed.tasksTotal).toBe(0);
    expect(removed.progress).toBe(0);
  });

  it('registra en la actividad la subida de fotografías, sin tocar las fotos', () => {
    const photo = (code: string, area: string) => ({ id: code, code, area, date: '', imageUrl: '' });

    const one = applyPhotosUploadedActivity(EMPTY, [photo('FOT-AAAA', 'Fachada')], 'Laura');
    expect(one.activities?.[0]).toMatchObject({ type: 'photo', title: 'Laura subió una fotografía' });
    expect(one.photos).toEqual(EMPTY.photos);

    const many = applyPhotosUploadedActivity(one, [photo('FOT-1', 'A'), photo('FOT-2', 'B')]);
    expect(many.activities?.[0].title).toBe(`${EMPTY.owner} subió 2 fotografías`);
    expect(many.activities).toHaveLength(2);
  });

  it('sin fotos subidas no cambia el proyecto', () => {
    expect(applyPhotosUploadedActivity(EMPTY, [])).toBe(EMPTY);
  });

  it('asigna integrantes del equipo preservando conteos de tareas y registrando actividad', () => {
    const withTask = applyAddProjectTasks(EMPTY, [
      { name: 'Revisar estructura', assignee: 'Laura Gómez', dueDateIso: '2026-11-18', status: 'pending' },
    ]).project;

    const result = applySaveProjectTeam(withTask, [
      { name: 'Laura Gómez', role: 'Coordinación técnica' },
      { name: 'Carlos Pérez', role: 'Responsable del proyecto' },
      { name: 'Juliana Rojas', role: 'Seguridad y SST' },
    ]);

    expect(result.saved).toHaveLength(3);
    expect(result.saved[0].taskCount).toBe(1);
    expect(result.saved[2].initials).toBe('JR');
    expect(result.project.team).toHaveLength(3);
    expect(result.project.activities?.[0].type).toBe('assignment');
  });
});
