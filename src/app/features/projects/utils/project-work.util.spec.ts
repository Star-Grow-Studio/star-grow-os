import { describe, expect, it } from 'vitest';

import { taskMetrics, toProjectWork, type ProjectWorkDto } from './project-work.util';

const DTO: ProjectWorkDto = {
  team: [{ id: 'm-1', userId: null, name: 'Juliana Rojas', role: 'Topógrafa', taskCount: 1 }],
  invitations: [],
  tasks: [
    {
      id: 't-1',
      name: 'Inspección',
      memberId: null,
      assignee: null,
      areaId: null,
      areaName: null,
      dueDate: '2026-11-18',
      status: 'completed',
      priority: 'high',
      description: null,
      estimatedMinutes: null,
    },
  ],
  activities: [
    {
      id: 'a-1',
      type: 'task_completed',
      title: 'Jesid cambió el estado de «Inspección»',
      detail: 'Pendiente → Completado',
      createdAt: new Date(2026, 11, 28, 21, 3).toISOString(),
    },
  ],
};

describe('project-work.util', () => {
  it('prepara equipo y tareas para la pantalla', () => {
    const work = toProjectWork(DTO);

    expect(work.team[0]).toMatchObject({ initials: 'JR', role: 'Topógrafa', userId: undefined });
    expect(work.tasks[0]).toMatchObject({ assignee: 'Sin asignar', dueDate: '18 Nov', dueDateIso: '2026-11-18' });
  });

  it('la actividad dice el cambio, la fecha y la hora', () => {
    expect(toProjectWork(DTO).activities[0]).toMatchObject({
      title: 'Jesid cambió el estado de «Inspección»',
      detail: 'Pendiente → Completado · 28 Dic 2026, 21:03',
    });
  });

  it('cuenta las tareas por estado', () => {
    expect(taskMetrics(toProjectWork(DTO).tasks)).toEqual({
      tasksTotal: 1,
      tasksCompleted: 1,
      tasksInProgress: 0,
      tasksPending: 0,
    });
  });
});
