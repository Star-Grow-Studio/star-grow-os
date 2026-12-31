import type { DevicePosition } from '@shared/utils/position.util';
import { HttpClient, HttpEventType } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, filter, map, repeat, retry } from 'rxjs';

import { ApiService } from '@core/http/api.service';
import { createHttpContext } from '@core/http/http-context.tokens';
import { Outbox, type OutboxRequest } from '@core/offline/outbox.service';
import { createUuid } from '@shared/utils/id.util';

import type {
  AssignmentPriority,
  AssignmentStatus,
  CreateNonComplianceDto,
} from '../models/assignment.model';

export interface Assignment {
  readonly id: string;
  /** Lo que el usuario puede hacer con ella. */
  readonly actions?: readonly string[];
  readonly code: string;
  readonly title: string;
  readonly description: string | null;
  readonly priority: AssignmentPriority;
  readonly status: AssignmentStatus;
  readonly overdue: boolean;
  readonly hasNonCompliance: boolean;
  readonly reopenedAt: string | null;
  readonly progress: number;
  readonly startDate: string | null;
  readonly dueDate: string;
  readonly estimatedMinutes: number | null;
  readonly projectId: string;
  readonly projectName: string;
  readonly projectCode: string;
  readonly createdAt: string;
  readonly createdByName: string;
  readonly startedAt: string | null;
  readonly completedAt: string | null;
  readonly areaId: string | null;
  readonly areaName: string | null;
  readonly subareaId: string | null;
  readonly subareaName: string | null;
  readonly assigneeId: string;
  readonly assigneeName: string;
  readonly evidencesCount: number;
  readonly latitude: number | null;
  readonly longitude: number | null;
  readonly radiusMeters: number;
  /** Reglas de la empresa; solo llegan en el detalle. */
  readonly rules?: {
    readonly minEvidences: number;
    readonly maxEvidences: number;
    readonly requireLocationToStart: boolean;
    readonly requireLocationToComplete: boolean;
  };
  readonly tasks: readonly { id: string; title: string; completed: boolean }[];
}

export interface Evidence {
  readonly id: string;
  readonly url: string;
  readonly fileName: string;
  readonly sizeBytes: number;
  readonly createdAt: string;
  /** `capturedAt`: cuándo se tomó; `createdAt` es cuándo llegó al servidor. */
  readonly metadata: Readonly<Record<string, string>>;
  /** Aún no ha salido de este dispositivo. */
  readonly pending?: boolean;
}

/** `cliente`: la escribió el solicitante desde el portal; lo que se le responde también lo ve. */
export type FeedbackCategory = 'novedad' | 'acceso' | 'comentario' | 'finalizacion' | 'cliente';

export interface FeedbackReply {
  readonly id: string;
  readonly comment: string;
  readonly createdAt: string;
  readonly authorName: string;
  readonly authorRole: string | null;
  /** Aún no ha salido de este dispositivo. */
  readonly pending?: boolean;
}

export interface FeedbackPost extends FeedbackReply {
  readonly category: FeedbackCategory;
  /** Correo o teléfono del solicitante. */
  readonly authorContact?: string | null;
  readonly photos?: readonly { readonly id: string; readonly name: string; readonly url: string }[];
  readonly replies: readonly FeedbackReply[];
}

export interface AssignmentHistory {
  readonly nonCompliances: readonly {
    id: string;
    title: string;
    description: string;
    correctiveAction: string | null;
    dueDate: string | null;
    detectedAt: string;
    resolvedAt: string | null;
    reportedByName: string | null;
  }[];
  readonly reopenings: readonly {
    id: string;
    reason: string;
    newDueDate: string;
    createdAt: string;
    previousCompletedAt: string | null;
    reopenedByName: string;
  }[];
  readonly changes: readonly {
    id: string;
    action: string;
    metadata: { fields?: string[]; from?: string; to?: string; reason?: string; title?: string };
    createdAt: string;
    actorName: string;
  }[];
}

export interface UpdateAssignment {
  readonly assigneeId: string;
  readonly title: string;
  readonly description?: string;
  readonly priority: AssignmentPriority;
  readonly startDate?: string;
  readonly dueDate: string;
  readonly estimatedMinutes?: number;
}

export interface Assignee {
  readonly userId: string;
  readonly name: string;
  readonly email: string;
}

export interface NewAssignment {
  readonly projectId: string;
  readonly areaId?: string;
  readonly assigneeId: string;
  readonly title: string;
  readonly description?: string;
  readonly priority: AssignmentPriority;
  readonly startDate?: string;
  readonly dueDate: string;
  readonly estimatedMinutes?: number;
  readonly tasks?: readonly string[];
}

export interface PhotoCapture {
  readonly blob: Blob;
  readonly latitude: number;
  readonly longitude: number;
  readonly accuracy: number;
}

export interface AssignmentChange {
  /** `connected` = (re)conexión: conviene volver a pedir los datos. */
  readonly type: 'connected' | 'created' | 'updated';
  readonly assignmentId?: string;
}

const STATUS_LABELS: Record<AssignmentStatus, string> = {
  pending: 'Pendiente',
  in_progress: 'En curso',
  completed: 'Completada',
  overdue: 'Vencida',
  stand_by: 'En espera',
  cancelled: 'Cancelada',
};

export const statusLabel = (a: Pick<Assignment, 'status' | 'overdue'>): string =>
  STATUS_LABELS[a.overdue ? 'overdue' : a.status];

const SILENT = { silentError: true } as const;
const path = (id = '') => `/assignments${id ? `/${encodeURIComponent(id)}` : ''}`;

@Injectable({ providedIn: 'root' })
export class AssignmentsApiService {
  private readonly api = inject(ApiService);
  private readonly http = inject(HttpClient);
  private readonly outbox = inject(Outbox);

  list(): Observable<Assignment[]> {
    return this.api.get<Assignment[]>(path());
  }

  get(id: string): Observable<Assignment> {
    return this.api.get<Assignment>(path(id), SILENT);
  }

  assignees(): Observable<Assignee[]> {
    return this.api.get<Assignee[]>(`${path()}/assignees`);
  }

  /** `null`: quedó en la cola de envío; `note` son los nombres con que se muestra mientras espera. */
  create(body: NewAssignment, note: { project: string; assignee: string }): Observable<Assignment | null> {
    return this.outbox.send<Assignment>({
      // Cada una en su grupo: si se rechaza, no detiene a las demás.
      scope: `new:${createUuid()}`,
      kind: 'create',
      label: 'Crear una asignación',
      method: 'POST',
      path: path(),
      body: { ...body },
      note,
      refresh: [path()],
    });
  }

  // El trabajo de campo se puede hacer sin red: `null` significa que quedó en la cola de envío.

  start(id: string, position?: DevicePosition): Observable<Assignment | null> {
    return this.field(id, { kind: 'start', label: 'Iniciar la labor', path: '/start', body: { ...position } });
  }

  complete(id: string, comment: string, position?: DevicePosition): Observable<Assignment | null> {
    return this.field(id, {
      kind: 'complete',
      label: 'Finalizar la labor',
      path: '/complete',
      body: { ...position, comment },
    });
  }

  /** Comentarios rápidos que la empresa configuró para el cierre. */
  quickComments(): Observable<readonly string[]> {
    return this.api.get<readonly string[]>(`${path()}/quick-comments`, SILENT);
  }

  toggleTask(id: string, taskId: string, completed: boolean): Observable<Assignment | null> {
    return this.field(id, {
      kind: 'task',
      label: completed ? 'Marcar una tarea' : 'Desmarcar una tarea',
      method: 'PATCH',
      path: `/tasks/${taskId}`,
      body: { completed },
      target: taskId,
    });
  }

  evidences(id: string): Observable<Evidence[]> {
    return this.api
      .get<Evidence[]>(`${path(id)}/evidences`, SILENT)
      .pipe(map((list) => list.map((e) => ({ ...e, url: this.api.resolve(`/${e.url}`) }))));
  }

  /** Fotos de la novedad que originó la asignación; vacío si no vino de una. */
  requestPhotos(id: string): Observable<{ id: string; name: string; url: string }[]> {
    return this.api
      .get<{ id: string; fileName: string; url: string }[]>(`${path(id)}/request-photos`, SILENT)
      .pipe(map((list) => list.map((f) => ({ id: f.id, name: f.fileName, url: this.api.resolve(`/${f.url}`) }))));
  }

  addEvidence(id: string, { blob, latitude, longitude, accuracy }: PhotoCapture): Observable<unknown> {
    return this.field(id, {
      kind: 'evidence',
      label: 'Subir una foto',
      path: '/evidences',
      body: { latitude, longitude, accuracy },
      photo: blob,
    });
  }

  feedback(id: string): Observable<FeedbackPost[]> {
    return this.api.get<FeedbackPost[]>(`${path(id)}/feedback`, SILENT).pipe(map((p) => this.withPhotoUrls(p)));
  }

  publish(id: string, category: FeedbackCategory, comment: string): Observable<FeedbackPost[] | null> {
    return this.field<FeedbackPost[]>(id, {
      kind: 'feedback',
      label: 'Publicar una observación',
      path: '/feedback',
      body: { category, comment },
    }).pipe(map((p) => p && this.withPhotoUrls(p)));
  }

  reply(id: string, postId: string, comment: string): Observable<FeedbackPost[] | null> {
    return this.field<FeedbackPost[]>(id, {
      kind: 'reply',
      label: 'Responder una observación',
      path: `/feedback/${postId}/replies`,
      body: { comment },
      target: postId,
    }).pipe(map((p) => p && this.withPhotoUrls(p)));
  }

  private field<T = Assignment>(
    id: string,
    { path: action, ...request }: Omit<OutboxRequest, 'scope' | 'refresh' | 'method'> & { method?: 'PATCH' },
  ): Observable<T | null> {
    const url = path(id);
    return this.outbox.send<T>({
      method: 'POST',
      ...request,
      scope: id,
      path: `${url}${action}`,
      refresh: [path(), url, `${url}/evidences`, `${url}/feedback`, `${url}/history`],
    });
  }

  /** Las fotos llegan con URL relativa a la API. */
  private withPhotoUrls(posts: readonly FeedbackPost[]): FeedbackPost[] {
    return posts.map((post) => ({
      ...post,
      photos: post.photos?.map((f) => ({ ...f, url: this.api.resolve(`/${f.url}`) })),
    }));
  }

  history(id: string): Observable<AssignmentHistory> {
    return this.api.get<AssignmentHistory>(`${path(id)}/history`, SILENT);
  }

  registerNonCompliance(
    id: string,
    body: Omit<CreateNonComplianceDto, 'assignmentId'>,
  ): Observable<AssignmentHistory> {
    return this.api.post<AssignmentHistory>(`${path(id)}/non-compliances`, body, SILENT);
  }

  reopen(
    id: string,
    body: { reason: string; dueDate: string; estimatedMinutes?: number },
  ): Observable<Assignment> {
    return this.api.post<Assignment>(`${path(id)}/reopen`, body, SILENT);
  }

  /** Sale de la espera por incumplimiento y vuelve al ciclo activo. */
  resume(id: string): Observable<Assignment> {
    return this.api.post<Assignment>(`${path(id)}/resume`, {}, SILENT);
  }

  update(id: string, body: UpdateAssignment): Observable<Assignment> {
    return this.api.put<Assignment>(path(id), body, SILENT);
  }

  cancel(id: string, reason: string): Observable<Assignment> {
    return this.api.post<Assignment>(`${path(id)}/cancel`, { reason }, SILENT);
  }

  addTask(id: string, title: string): Observable<Assignment> {
    return this.api.post<Assignment>(`${path(id)}/tasks`, { title }, SILENT);
  }

  removeTask(id: string, taskId: string): Observable<Assignment> {
    return this.api.delete<Assignment>(`${path(id)}/tasks/${encodeURIComponent(taskId)}`, SILENT);
  }

  changes(): Observable<AssignmentChange> {
    return this.api.events<AssignmentChange>(`${path()}/stream`) as Observable<AssignmentChange>;
  }
}
