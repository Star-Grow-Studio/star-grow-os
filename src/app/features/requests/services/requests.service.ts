import { Injectable, computed, inject, signal, type Signal } from '@angular/core';
import { Observable, catchError, map, of, tap } from 'rxjs';

import type { AppError } from '@shared/models/app-error.model';
import { ApiService } from '@core/http/api.service';
import { NotificationService } from '@core/notifications/services/notification.service';
import { PermissionService } from '@core/permissions/services/permission.service';

import type {
  AddActivityDto,
  AssignEmployeeDto,
  ChangeStatusDto,
  ConvertToAssignmentDto,
  ProjectPortalConfig,
  RequestAttachment,
  RequestFilters,
  RequestItem,
  RequestKpis,
} from '../models/request.model';
import { REQUEST_CATEGORY_LABELS, REQUEST_STATUS_MAP } from '../models/request.model';

type RequestAction = 'manage' | 'assign' | 'convert' | 'configure-portal';

export interface CollaboratorOption {
  readonly id: string;
  readonly name: string;
}

const SILENT = { silentError: true } as const;
const path = (suffix = '') => `/requests${suffix}`;

/** Bandeja de solicitudes contra `api-stos`, con el estado que comparten las pantallas. */
@Injectable({ providedIn: 'root' })
export class RequestsService {
  private readonly api = inject(ApiService);
  private readonly notifications = inject(NotificationService);
  private readonly permissions = inject(PermissionService);

  private readonly requestsSignal = signal<readonly RequestItem[]>([]);
  /** Hasta la primera respuesta; las recargas conservan lo que ya se ve. */
  readonly loading = signal(true);
  private readonly portalConfigsSignal = signal<readonly ProjectPortalConfig[]>([]);
  private readonly collaboratorsSignal = signal<readonly CollaboratorOption[]>([]);

  readonly requests = this.requestsSignal.asReadonly();
  readonly portalConfigs = this.portalConfigsSignal.asReadonly();
  readonly collaborators = this.collaboratorsSignal.asReadonly();

  readonly kpis: Signal<RequestKpis> = computed(() => {
    const list = this.requestsSignal();
    const count = (...statuses: RequestItem['status'][]) =>
      list.filter((r) => statuses.includes(r.status)).length;
    return {
      total: list.length,
      pendingValidation: count('RECEIVED', 'IN_REVIEW'),
      inProgress: count('IN_PROGRESS', 'ASSIGNED'),
      waitingRequester: count('WAITING_REQUESTER'),
      resolved: count('RESOLVED'),
      closed: count('CLOSED'),
      rejected: count('REJECTED'),
    };
  });

  /** Cambios en vivo; `connected` llega al (re)conectar. */
  changes(): Observable<{ type: string; requestId?: string }> {
    return this.api.events<{ type: string; requestId?: string }>(path('/stream'));
  }

  /** Con una solicitud, si puede hacerlo en su proyecto; sin ella, si puede en alguno. */
  can(action: RequestAction, request: RequestItem | null = null): boolean {
    return this.permissions.allows(request, `requests:${action}`);
  }

  load(): void {
    this.api.get<RequestItem[]>(path(), SILENT).subscribe({
      next: (list) => {
        this.requestsSignal.set(list.map((r) => this.toItem(r)));
        this.loading.set(false);
      },
      error: (error: AppError) => {
        this.loading.set(false);
        this.fail(error);
      },
    });
  }

  loadOne(id: string): Observable<boolean> {
    return this.api.get<RequestItem>(path(`/${encodeURIComponent(id)}`), SILENT).pipe(
      tap((request) => this.store(request)),
      map(() => true),
      catchError((error: AppError) => {
        this.fail(error);
        return of(false);
      }),
    );
  }

  loadPortals(): void {
    this.api.get<ProjectPortalConfig[]>(path('/portals'), SILENT).subscribe({
      next: (configs) => this.portalConfigsSignal.set(configs),
      error: (error: AppError) => this.fail(error),
    });
  }

  loadCollaborators(): void {
    if (!this.can('assign') && !this.can('convert')) return;
    this.api.get<{ userId: string; name: string }[]>(path('/assignees'), SILENT).subscribe({
      next: (list) => this.collaboratorsSignal.set(list.map((e) => ({ id: e.userId, name: e.name }))),
      error: (error: AppError) => this.fail(error),
    });
  }

  getRequests(filters?: RequestFilters): readonly RequestItem[] {
    const list = this.requestsSignal();
    if (!filters) return list;

    const q = filters.search?.toLowerCase().trim();
    const matches = (value: string | undefined, filter: string | undefined) =>
      !filter || filter === 'all' || value === filter;

    return list.filter(
      (r) =>
        (!q ||
          [r.radicado, r.requesterName, r.spaceLocation, r.description, r.assignedEmployeeName].some(
            (value) => value?.toLowerCase().includes(q),
          )) &&
        matches(r.projectId, filters.projectId) &&
        matches(r.status, filters.status) &&
        matches(r.category, filters.category) &&
        matches(r.assignedEmployeeId, filters.assignedEmployeeId) &&
        matches(r.priority, filters.priority),
    );
  }

  getRequestById(id: string): RequestItem | null {
    return this.requestsSignal().find((r) => r.id === id) ?? null;
  }

  assignEmployee(requestId: string, dto: AssignEmployeeDto): void {
    this.update(
      this.api.patch<RequestItem>(path(`/${requestId}/assignee`), { employeeId: dto.employeeId }, SILENT),
      `Solicitud asignada a ${dto.employeeName}.`,
    ).subscribe();
  }

  changeStatus(requestId: string, dto: ChangeStatusDto): void {
    const note = dto.rejectionReason || dto.resolutionNote || dto.comment || undefined;
    this.update(
      this.api.patch<RequestItem>(path(`/${requestId}/status`), { status: dto.newStatus, note }, SILENT),
      `Estado actualizado a: ${REQUEST_STATUS_MAP[dto.newStatus].label}.`,
    ).subscribe();
  }

  /** Emite `true` si quedó registrada, para que la pantalla solo entonces limpie el texto. */
  addActivity(requestId: string, dto: AddActivityDto): Observable<boolean> {
    return this.update(
      this.api.post<RequestItem>(
        path(`/${requestId}/activities`),
        { type: dto.type, content: dto.content.trim() },
        SILENT,
      ),
      dto.type === 'public_response'
        ? 'Respuesta pública enviada al reportante.'
        : 'Nota interna confidencial registrada.',
    );
  }

  convertToAssignment(requestId: string, dto: ConvertToAssignmentDto): Observable<boolean> {
    return this.update(
      this.api.post<RequestItem>(
        path(`/${requestId}/convert`),
        {
          assigneeId: dto.collaboratorId,
          areaId: dto.areaId || undefined,
          title: dto.title.trim(),
          dueDate: dto.dueDate,
          estimatedMinutes: dto.estimatedMinutes || undefined,
        },
        SILENT,
      ),
      'Asignación creada y vinculada a la novedad.',
    );
  }

  getPortalConfig(projectId: string): ProjectPortalConfig | null {
    return this.portalConfigsSignal().find((c) => c.projectId === projectId) ?? null;
  }

  updatePortalConfig(projectId: string, patch: Partial<ProjectPortalConfig>): void {
    const { isEnabled, isReceptionEnabled, categories } = patch;
    this.api
      .put<ProjectPortalConfig>(path(`/portals/${projectId}`), { isEnabled, isReceptionEnabled, categories }, SILENT)
      .subscribe({
        next: (saved) => {
          this.portalConfigsSignal.update((all) => all.map((c) => (c.projectId === projectId ? saved : c)));
          this.notifications.success('Configuración del portal actualizada con éxito.');
        },
        error: (error: AppError) => this.fail(error),
      });
  }

  private update(request: Observable<RequestItem>, message: string): Observable<boolean> {
    return request.pipe(
      tap((saved) => {
        this.store(saved);
        this.notifications.success(message);
      }),
      map(() => true),
      catchError((error: AppError) => {
        this.fail(error);
        return of(false);
      }),
    );
  }

  private store(request: RequestItem): void {
    const item = this.toItem(request);
    this.requestsSignal.update((list) =>
      list.some((r) => r.id === item.id) ? list.map((r) => (r.id === item.id ? item : r)) : [item, ...list],
    );
  }

  /** El listado no trae bitácora ni adjuntos; los archivos llegan con URL relativa. */
  private toItem(request: RequestItem): RequestItem {
    return {
      ...request,
      categoryLabel: REQUEST_CATEGORY_LABELS[request.category],
      activities: (request.activities ?? []).map((a) => ({ ...a, attachments: this.withUrls(a.attachments) })),
      attachments: this.withUrls(request.attachments),
    };
  }

  private withUrls(files: readonly RequestAttachment[] = []): readonly RequestAttachment[] {
    return files.map((f) => ({ ...f, url: this.api.resolve(`/${f.url}`) }));
  }

  private fail(error: AppError): void {
    this.notifications.error(error.userMessage);
  }
}
