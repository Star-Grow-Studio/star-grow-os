import { Injectable, inject } from '@angular/core';
import { map, type Observable } from 'rxjs';

import { ApiService } from '@core/http/api.service';

import type { RecurrentFrequency, RecurrentTask } from '../models/assignment.model';
import type { Assignment } from './assignments-api.service';

export interface RecurrentTaskRow extends RecurrentTask {
  /** Falso si el responsable dejó de estar activo o el proyecto no tiene ubicación. */
  readonly configured: boolean;
  readonly todayAssignment: { id: string; code: string } | null;
}

export interface SaveRecurrentTask {
  readonly projectId: string;
  readonly areaId?: string;
  readonly assigneeId: string;
  readonly title: string;
  readonly description?: string;
  readonly estimatedMinutes: number;
  readonly frequency: RecurrentFrequency;
  readonly daysOfWeek?: readonly number[];
  readonly dayOfMonth?: number;
  readonly isActive: boolean;
}

interface RecurrentTaskResponse extends Omit<SaveRecurrentTask, 'areaId' | 'description'> {
  readonly id: string;
  readonly projectName: string;
  readonly areaId: string | null;
  readonly areaName: string | null;
  readonly assigneeName: string;
  readonly description: string | null;
  readonly configured: boolean;
  readonly todayAssignment: RecurrentTaskRow['todayAssignment'];
}

const SILENT = { silentError: true } as const;
const path = (id = '') => `/recurrent-tasks${id ? `/${encodeURIComponent(id)}` : ''}`;

/** Tareas recurrentes contra `api-stos`. */
@Injectable({ providedIn: 'root' })
export class RecurrentTasksApiService {
  private readonly api = inject(ApiService);

  list(): Observable<RecurrentTaskRow[]> {
    return this.api.get<RecurrentTaskResponse[]>(path(), SILENT).pipe(map((tasks) => tasks.map(toRow)));
  }

  save(id: string | null, body: SaveRecurrentTask): Observable<RecurrentTaskRow> {
    const request = id
      ? this.api.put<RecurrentTaskResponse>(path(id), body, SILENT)
      : this.api.post<RecurrentTaskResponse>(path(), body, SILENT);
    return request.pipe(map(toRow));
  }

  setActive(id: string, isActive: boolean): Observable<unknown> {
    return this.api.patch(path(id), { isActive }, SILENT);
  }

  duplicate(id: string): Observable<unknown> {
    return this.api.post(`${path(id)}/duplicate`, {}, SILENT);
  }

  remove(id: string): Observable<unknown> {
    return this.api.delete(path(id), SILENT);
  }

  generate(id: string): Observable<Assignment> {
    return this.api.post<Assignment>(`${path(id)}/generate`, {}, SILENT);
  }
}

const DAY_NAMES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'] as const;

/** Texto de la programación, igual en la tabla y en la vista previa del formulario. */
export function periodicityLabel(
  frequency: RecurrentFrequency,
  daysOfWeek: readonly number[] = [],
  dayOfMonth = 1,
): string {
  if (frequency === 'monthly') return `Mensual (Día ${dayOfMonth} de cada mes)`;
  const sorted = [...daysOfWeek].sort((a, b) => a - b);
  const names = sorted.map((day) => DAY_NAMES[day]).join(', ');
  if (frequency === 'weekly') return `Semanal (${names})`;
  if (sorted.length === 7) return 'Diaria (Todos los días)';
  if (sorted.join(',') === '1,2,3,4,5') return 'Diaria (Lunes a Viernes)';
  if (sorted.join(',') === '1,2,3,4,5,6') return 'Diaria (Lunes a Sábado)';
  return `Diaria (${names})`;
}

function toRow(task: RecurrentTaskResponse): RecurrentTaskRow {
  return {
    id: task.id,
    tenantId: '',
    projectId: task.projectId,
    projectName: task.projectName,
    areaId: task.areaId ?? '',
    areaName: task.areaName ?? '',
    defaultEmployee: task.assigneeId,
    defaultEmployeeName: task.assigneeName,
    title: task.title,
    description: task.description ?? '',
    estimatedMinutes: task.estimatedMinutes,
    isActive: task.isActive,
    isTemplate: true,
    periodicity: {
      frequency: task.frequency,
      label: periodicityLabel(task.frequency, task.daysOfWeek, task.dayOfMonth),
      daysOfWeek: task.daysOfWeek,
      dayOfMonth: task.dayOfMonth ?? undefined,
    },
    configured: task.configured,
    todayAssignment: task.todayAssignment,
  };
}
