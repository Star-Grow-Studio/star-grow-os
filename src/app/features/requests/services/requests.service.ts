import { Injectable, computed, inject, signal, type Signal, type WritableSignal } from '@angular/core';
import { StorageService, STORAGE_KEYS } from '@core/storage';
import { NotificationService } from '@core/notifications/services/notification.service';
import { PermissionService } from '@core/permissions/services/permission.service';
import { Permission } from '@core/permissions/models/permission.model';
import { AssignmentBridgeService } from '@core/assignments-bridge/assignment-bridge.service';
import type {
  AddActivityDto,
  AssignEmployeeDto,
  ChangeStatusDto,
  ConvertToAssignmentDto,
  ProjectPortalConfig,
  RequestActivity,
  RequestFilters,
  RequestItem,
  RequestKpis,
  RequestStatus,
} from '../models/request.model';
import { DEFAULT_PORTAL_CONFIGS, INITIAL_REQUESTS } from '../models/request-seed.data';

export interface CollaboratorOption {
  readonly id: string;
  readonly name: string;
  readonly role: string;
}

export const OPERA_COLLABORATORS: readonly CollaboratorOption[] = [
  { id: 'collab-1', name: 'Carlos Pérez', role: 'Operaciones de Campo' },
  { id: 'collab-2', name: 'Laura Gómez', role: 'Técnica de Mantenimiento' },
  { id: 'collab-3', name: 'Andrés Ruiz', role: 'Coordinador Eléctrico' },
];

@Injectable({ providedIn: 'root' })
export class RequestsService {
  private readonly storage: StorageService | null;
  private readonly notifications: NotificationService | null;
  private readonly permissions: PermissionService | null;
  private readonly assignmentBridge: AssignmentBridgeService | null;

  private readonly requestsSignal: WritableSignal<readonly RequestItem[]>;
  private readonly portalConfigsSignal: WritableSignal<readonly ProjectPortalConfig[]>;

  readonly requests: Signal<readonly RequestItem[]>;
  readonly portalConfigs: Signal<readonly ProjectPortalConfig[]>;
  readonly collaborators = OPERA_COLLABORATORS;

  readonly kpis: Signal<RequestKpis>;

  constructor(
    storage?: StorageService | null,
    notifications?: NotificationService | null,
    permissions?: PermissionService | null,
    assignmentBridge?: AssignmentBridgeService | null
  ) {
    this.storage = storage !== undefined ? storage : this.safeInject(StorageService);
    this.notifications = notifications !== undefined ? notifications : this.safeInject(NotificationService);
    this.permissions = permissions !== undefined ? permissions : this.safeInject(PermissionService);
    this.assignmentBridge = assignmentBridge !== undefined ? assignmentBridge : this.safeInject(AssignmentBridgeService);

    this.requestsSignal = signal<readonly RequestItem[]>(this.loadInitialRequests());
    this.portalConfigsSignal = signal<readonly ProjectPortalConfig[]>(this.loadInitialPortalConfigs());
    this.requests = this.requestsSignal.asReadonly();
    this.portalConfigs = this.portalConfigsSignal.asReadonly();

    this.kpis = computed(() => {
      const list = this.requestsSignal();
      const total = list.length;
      const received = list.filter((r) => r.status === 'RECEIVED').length;
      const inReview = list.filter((r) => r.status === 'IN_REVIEW').length;
      const inProgress = list.filter((r) => r.status === 'IN_PROGRESS' || r.status === 'ASSIGNED').length;
      const waitingRequester = list.filter((r) => r.status === 'WAITING_REQUESTER').length;
      const resolved = list.filter((r) => r.status === 'RESOLVED').length;
      const closed = list.filter((r) => r.status === 'CLOSED').length;
      const rejected = list.filter((r) => r.status === 'REJECTED').length;

      return {
        total,
        pendingValidation: received + inReview,
        inProgress,
        waitingRequester,
        resolved,
        closed,
        rejected,
      };
    });
  }

  private safeInject<T>(token: any): T | null {
    try {
      return inject(token, { optional: true }) ?? null;
    } catch {
      return null;
    }
  }

  canManageRequests(): boolean {
    if (!this.permissions) {
      return true;
    }
    return this.permissions.hasAnyPermission([Permission.REQUEST_MANAGE]);
  }

  getRequests(filters?: RequestFilters): readonly RequestItem[] {
    let list = this.requestsSignal();

    if (!filters) {
      return list;
    }

    if (filters.search && filters.search.trim()) {
      const q = filters.search.toLowerCase().trim();
      list = list.filter(
        (r) =>
          r.radicado.toLowerCase().includes(q) ||
          r.requesterName.toLowerCase().includes(q) ||
          r.spaceLocation.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q) ||
          (r.assignedEmployeeName && r.assignedEmployeeName.toLowerCase().includes(q))
      );
    }

    if (filters.projectId && filters.projectId !== 'all') {
      list = list.filter((r) => r.projectId === filters.projectId);
    }

    if (filters.status && filters.status !== 'all') {
      list = list.filter((r) => r.status === filters.status);
    }

    if (filters.category && filters.category !== 'all') {
      list = list.filter((r) => r.category === filters.category);
    }

    if (filters.assignedEmployeeId && filters.assignedEmployeeId !== 'all') {
      list = list.filter((r) => r.assignedEmployeeId === filters.assignedEmployeeId);
    }

    if (filters.priority && filters.priority !== 'all') {
      list = list.filter((r) => r.priority === filters.priority);
    }

    return list;
  }

  getRequestById(id: string): RequestItem | null {
    return this.requestsSignal().find((r) => r.id === id) ?? null;
  }

  getRequestByRadicado(radicado: string): RequestItem | null {
    return this.requestsSignal().find((r) => r.radicado.toUpperCase() === radicado.toUpperCase().trim()) ?? null;
  }

  assignEmployee(requestId: string, dto: AssignEmployeeDto): boolean {
    if (!this.canManageRequests()) {
      this.notifications?.error('No tienes permisos para reasignar solicitudes.');
      return false;
    }

    const current = this.getRequestById(requestId);
    if (!current) {
      return false;
    }

    const previousStatus = current.status;
    const newStatus: RequestStatus = previousStatus === 'RECEIVED' ? 'ASSIGNED' : previousStatus;

    const activity: RequestActivity = {
      id: `act-${Date.now()}`,
      requestId,
      type: 'assignment_change',
      authorId: 'admin-active',
      authorName: 'Equipo de Operaciones',
      authorRole: 'Asignador',
      content: `Solicitud asignada a ${dto.employeeName} para su atención.`,
      createdAt: new Date().toISOString(),
      metadata: {
        previousStatus,
        newStatus,
        assignedToId: dto.employeeId,
        assignedToName: dto.employeeName,
      },
    };

    const updated: RequestItem = {
      ...current,
      assignedEmployeeId: dto.employeeId,
      assignedEmployeeName: dto.employeeName,
      status: newStatus,
      updatedAt: new Date().toISOString(),
      activities: [activity, ...current.activities],
    };

    this.saveRequest(updated);
    this.notifications?.success(`Solicitud asignada a ${dto.employeeName}.`);
    return true;
  }

  changeStatus(requestId: string, dto: ChangeStatusDto): boolean {
    if (!this.canManageRequests()) {
      this.notifications?.error('No tienes permisos para cambiar el estado de solicitudes.');
      return false;
    }

    const current = this.getRequestById(requestId);
    if (!current) {
      return false;
    }

    const now = new Date().toISOString();
    let content = `Estado cambiado de ${current.status} a ${dto.newStatus}.`;

    if (dto.newStatus === 'REJECTED' && dto.rejectionReason) {
      content = `Solicitud rechazada: ${dto.rejectionReason}`;
    } else if (dto.newStatus === 'RESOLVED' && dto.resolutionNote) {
      content = `Solución registrada: ${dto.resolutionNote}`;
    } else if (dto.comment) {
      content = dto.comment;
    }

    const activity: RequestActivity = {
      id: `act-${Date.now()}`,
      requestId,
      type: 'status_change',
      authorId: 'admin-active',
      authorName: 'Equipo de Operaciones',
      content,
      createdAt: now,
      metadata: {
        previousStatus: current.status,
        newStatus: dto.newStatus,
        rejectionReason: dto.rejectionReason,
        resolutionNote: dto.resolutionNote,
      },
    };

    const updated: RequestItem = {
      ...current,
      status: dto.newStatus,
      rejectionReason: dto.rejectionReason || current.rejectionReason,
      resolutionDescription: dto.resolutionNote || current.resolutionDescription,
      resolvedAt: dto.newStatus === 'RESOLVED' ? now : current.resolvedAt,
      closedAt: dto.newStatus === 'CLOSED' ? now : current.closedAt,
      updatedAt: now,
      activities: [activity, ...current.activities],
    };

    this.saveRequest(updated);
    this.notifications?.success(`Estado actualizado a: ${dto.newStatus}.`);
    return true;
  }

  addActivity(requestId: string, dto: AddActivityDto): boolean {
    const current = this.getRequestById(requestId);
    if (!current) {
      return false;
    }

    if (!dto.content || !dto.content.trim()) {
      this.notifications?.error('El mensaje no puede estar vacío.');
      return false;
    }

    const now = new Date().toISOString();
    const isPublic = dto.type === 'public_response';

    const activity: RequestActivity = {
      id: `act-${Date.now()}`,
      requestId,
      type: dto.type,
      authorId: 'user-active',
      authorName: 'Equipo de Operaciones',
      authorRole: 'Atención al Reportante',
      content: dto.content.trim(),
      createdAt: now,
      attachments: dto.attachments ?? [],
    };

    const updated: RequestItem = {
      ...current,
      updatedAt: now,
      activities: [activity, ...current.activities],
    };

    this.saveRequest(updated);
    this.notifications?.success(
      isPublic
        ? 'Respuesta pública enviada al reportante.'
        : 'Nota interna confidencial registrada.'
    );
    return true;
  }

  convertToAssignment(
    requestId: string,
    dto: ConvertToAssignmentDto
  ): { assignmentId: string; assignmentCode: string } | null {
    if (!this.canManageRequests()) {
      this.notifications?.error('No tienes permisos para crear asignaciones.');
      return null;
    }

    const current = this.getRequestById(requestId);
    if (!current) {
      return null;
    }

    if (current.associatedAssignmentId) {
      this.notifications?.warning(
        `Esta solicitud ya tiene una asignación vinculada (${current.associatedAssignmentCode || current.associatedAssignmentId}).`
      );
      return null;
    }

    let createdId = `asg-${Date.now()}`;
    let createdCode = `A-${Math.floor(200 + Math.random() * 50)}`;

    if (this.assignmentBridge) {
      try {
        const result = this.assignmentBridge.createFromBridge({
          projectId: current.projectId,
          areaId: dto.areaId || null,
          collaboratorId: dto.collaboratorId,
          title: dto.title.trim() || current.description.slice(0, 80),
          description: dto.description || `Originada de la novedad ${current.radicado} (${current.spaceLocation}): ${current.description}`,
          priority: current.priority,
          estimatedMinutes: dto.estimatedMinutes || 60,
        });
        createdId = result.id;
        createdCode = result.code;
      } catch (err) {
        console.error('Error invoking assignmentBridge, using fallback creation', err);
      }
    }

    const now = new Date().toISOString();
    const activity: RequestActivity = {
      id: `act-${Date.now()}`,
      requestId,
      type: 'converted_to_assignment',
      authorId: 'admin-active',
      authorName: 'Equipo de Operaciones',
      authorRole: 'Asignador',
      content: `Solicitud convertida en asignación operativa «${dto.title}» (${createdCode}).`,
      createdAt: now,
      metadata: {
        assignmentId: createdId,
        assignmentCode: createdCode,
      },
    };

    const updated: RequestItem = {
      ...current,
      associatedAssignmentId: createdId,
      associatedAssignmentCode: createdCode,
      status: current.status === 'RECEIVED' ? 'ASSIGNED' : current.status,
      updatedAt: now,
      activities: [activity, ...current.activities],
    };

    this.saveRequest(updated);
    this.notifications?.success(`Asignación ${createdCode} generada y vinculada a la novedad.`);
    return { assignmentId: createdId, assignmentCode: createdCode };
  }

  // Métodos de configuración del portal público por proyecto
  getPortalConfig(projectId: string, fallbackProjectName?: string): ProjectPortalConfig {
    const existing = this.portalConfigsSignal().find((c) => c.projectId === projectId);
    if (existing) {
      return existing;
    }

    const defaultSlug =
      projectId.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') ||
      `proyecto-${projectId}`;

    const newConfig: ProjectPortalConfig = {
      projectId,
      projectName: fallbackProjectName || `Proyecto ${projectId}`,
      slug: defaultSlug,
      isEnabled: true,
      isReceptionEnabled: true,
      welcomeTitle: `Portal de Novedades y Solicitudes · ${fallbackProjectName || projectId}`,
      welcomeDescription:
        'Registra requerimientos técnicos, novedades o consultas operativas. Nuestro equipo dará seguimiento continuo.',
      categories: DEFAULT_PORTAL_CONFIGS[0].categories.map((cat) => ({ ...cat })),
      updatedAt: new Date().toISOString(),
    };

    const next = [...this.portalConfigsSignal(), newConfig];
    this.portalConfigsSignal.set(next);
    this.storage?.write(STORAGE_KEYS.portalConfigs, next);
    return newConfig;
  }

  getPortalConfigBySlug(slug: string): ProjectPortalConfig | null {
    const normalized = slug.toLowerCase().trim();
    return this.portalConfigsSignal().find((c) => c.slug.toLowerCase() === normalized) ?? null;
  }

  updatePortalConfig(projectId: string, patch: Partial<ProjectPortalConfig>): boolean {
    if (!this.canManageRequests()) {
      this.notifications?.error('No tienes permisos para modificar la configuración del portal.');
      return false;
    }

    const configs = this.portalConfigsSignal();
    const index = configs.findIndex((c) => c.projectId === projectId);
    let next: ProjectPortalConfig[];

    if (index === -1) {
      const base = this.getPortalConfig(projectId);
      const updated: ProjectPortalConfig = {
        ...base,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      next = [...this.portalConfigsSignal().filter((c) => c.projectId !== projectId), updated];
    } else {
      const existing = configs[index];
      const updated: ProjectPortalConfig = {
        ...existing,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      next = [...configs];
      next[index] = updated;
    }

    this.portalConfigsSignal.set(next);
    this.storage?.write(STORAGE_KEYS.portalConfigs, next);
    this.notifications?.success('Configuración del portal actualizada con éxito.');
    return true;
  }

  /** Guarda o añade una solicitud y persiste en almacenamiento local */
  saveRequest(item: RequestItem): void {
    const list = this.requestsSignal();
    const index = list.findIndex((r) => r.id === item.id);
    let next: RequestItem[];

    if (index >= 0) {
      next = [...list];
      next[index] = item;
    } else {
      next = [item, ...list];
    }

    this.requestsSignal.set(next);
    this.storage?.write(STORAGE_KEYS.requests, next);
  }

  private loadInitialRequests(): readonly RequestItem[] {
    const stored = this.storage?.read<RequestItem[]>(STORAGE_KEYS.requests);
    if (stored && Array.isArray(stored) && stored.length > 0) {
      return stored;
    }
    return INITIAL_REQUESTS;
  }

  private loadInitialPortalConfigs(): readonly ProjectPortalConfig[] {
    const stored = this.storage?.read<ProjectPortalConfig[]>(STORAGE_KEYS.portalConfigs);
    if (stored && Array.isArray(stored) && stored.length > 0) {
      return stored;
    }
    return DEFAULT_PORTAL_CONFIGS;
  }
}
