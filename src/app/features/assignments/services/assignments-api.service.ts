import { HttpClient, HttpEventType } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, filter, map, repeat, retry } from 'rxjs';

import { ApiService } from '@core/http/api.service';
import { createHttpContext } from '@core/http/http-context.tokens';

import type {
  AssignmentPriority,
  AssignmentStatus,
  CreateNonComplianceDto,
} from '../models/assignment.model';

export interface Assignment {
  readonly id: string;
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
  readonly tasks: readonly { id: string; title: string; completed: boolean }[];
}

export interface Evidence {
  readonly id: string;
  readonly url: string;
  readonly fileName: string;
  readonly sizeBytes: number;
  readonly createdAt: string;
  readonly metadata: Readonly<Record<string, string>>;
}

export type FeedbackCategory = 'novedad' | 'acceso' | 'comentario';

export interface FeedbackReply {
  readonly id: string;
  readonly comment: string;
  readonly createdAt: string;
  readonly authorName: string;
  readonly authorRole: string | null;
}

export interface FeedbackPost extends FeedbackReply {
  readonly category: FeedbackCategory;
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
  cancelled: 'Cancelada',
};

export const statusLabel = (a: Pick<Assignment, 'status' | 'overdue'>): string =>
  STATUS_LABELS[a.overdue ? 'overdue' : a.status];

const SILENT = { silentError: true } as const;
const path = (id = '') => `/assignments${id ? `/${encodeURIComponent(id)}` : ''}`;

/** Asignaciones contra `api-stos`, incluidos los avisos en vivo. */
@Injectable({ providedIn: 'root' })
export class AssignmentsApiService {
  private readonly api = inject(ApiService);
  private readonly http = inject(HttpClient);

  list(): Observable<Assignment[]> {
    return this.api.get<Assignment[]>(path());
  }

  get(id: string): Observable<Assignment> {
    return this.api.get<Assignment>(path(id), SILENT);
  }

  assignees(): Observable<Assignee[]> {
    return this.api.get<Assignee[]>(`${path()}/assignees`);
  }

  create(body: NewAssignment): Observable<Assignment> {
    return this.api.post<Assignment>(path(), body, SILENT);
  }

  start(id: string): Observable<Assignment> {
    return this.api.post<Assignment>(`${path(id)}/start`, {}, SILENT);
  }

  complete(id: string): Observable<Assignment> {
    return this.api.post<Assignment>(`${path(id)}/complete`, {}, SILENT);
  }

  toggleTask(id: string, taskId: string, completed: boolean): Observable<Assignment> {
    return this.api.patch<Assignment>(`${path(id)}/tasks/${taskId}`, { completed }, SILENT);
  }

  evidences(id: string): Observable<Evidence[]> {
    return this.api
      .get<Evidence[]>(`${path(id)}/evidences`, SILENT)
      .pipe(map((list) => list.map((e) => ({ ...e, url: this.api.resolve(`/${e.url}`) }))));
  }

  addEvidence(id: string, photo: PhotoCapture): Observable<unknown> {
    const body = new FormData();
    body.append('latitude', String(photo.latitude));
    body.append('longitude', String(photo.longitude));
    body.append('accuracy', String(photo.accuracy));
    body.append('file', photo.blob, `evidencia-${Date.now()}.jpg`);
    return this.api.post(`${path(id)}/evidences`, body, SILENT);
  }

  feedback(id: string): Observable<FeedbackPost[]> {
    return this.api.get<FeedbackPost[]>(`${path(id)}/feedback`, SILENT);
  }

  publish(id: string, category: FeedbackCategory, comment: string): Observable<FeedbackPost[]> {
    return this.api.post<FeedbackPost[]>(`${path(id)}/feedback`, { category, comment }, SILENT);
  }

  reply(id: string, postId: string, comment: string): Observable<FeedbackPost[]> {
    return this.api.post<FeedbackPost[]>(`${path(id)}/feedback/${postId}/replies`, { comment }, SILENT);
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

  /** Server-Sent Events leídos con `HttpClient`, para enviar la sesión como en el resto. */
  changes(): Observable<AssignmentChange> {
    return new Observable<AssignmentChange>((subscriber) => {
      let read = 0;
      let connected = false;
      return this.http
        .get(this.api.resolve(`${path()}/stream`), {
          observe: 'events',
          responseType: 'text',
          reportProgress: true,
          context: createHttpContext({ silentError: true, skipLoading: true }),
        })
        .pipe(
          filter((event) => event.type === HttpEventType.DownloadProgress),
          map((event) => (event as { partialText?: string }).partialText ?? ''),
        )
        .subscribe({
          next: (text) => {
            const end = text.lastIndexOf('\n\n');
            if (end < read) return;
            const chunk = text.slice(read, end);
            read = end + 2;
            for (const line of chunk.split('\n')) {
              if (!line.startsWith('data:')) continue;
              const data = JSON.parse(line.slice(5)) as { type: string; assignmentId?: string };
              if (data.type !== 'ping') subscriber.next(data as AssignmentChange);
              else if (!connected) {
                connected = true;
                subscriber.next({ type: 'connected' });
              }
            }
          },
          error: (error) => subscriber.error(error),
          complete: () => subscriber.complete(),
        });
    }).pipe(retry({ delay: 5000 }), repeat({ delay: 3000 }));
  }
}
