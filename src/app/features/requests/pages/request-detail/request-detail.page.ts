import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';

import { IconComponent } from '@shared/components/icon/icon.component';
import { BadgeComponent } from '@shared/components/badge/badge.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import { RequestsService, type CollaboratorOption } from '../../services/requests.service';
import type {
  RequestActivity,
  RequestActivityType,
  RequestCategory,
  RequestItem,
  RequestPriority,
  RequestStatus,
} from '../../models/request.model';
import {
  REQUEST_CATEGORY_LABELS,
  REQUEST_PRIORITY_LABELS,
  REQUEST_STATUS_MAP,
} from '../../models/request.model';
import { RequestStatusModalComponent } from '../../components/request-status-modal/request-status-modal.component';
import { ConvertAssignmentModalComponent } from '../../components/convert-assignment-modal/convert-assignment-modal.component';

export type ActivityFilterType = 'all' | 'public' | 'internal';

@Component({
  selector: 'sg-request-detail-page',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    FormsModule,
    IconComponent,
    BadgeComponent,
    SelectComponent,
    RequestStatusModalComponent,
    ConvertAssignmentModalComponent,
  ],
  templateUrl: './request-detail.page.html',
  styleUrl: './request-detail.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RequestDetailPage {
  private readonly requestsService: RequestsService;
  private readonly router: Router;
  private readonly route?: ActivatedRoute;

  // Signal del ID de solicitud (/app/novedades/:id)
  readonly id = signal<string>('req-1');

  // Modales
  readonly isStatusModalOpen = signal(false);
  readonly pendingTargetStatus = signal<RequestStatus>('IN_PROGRESS');
  readonly isConvertModalOpen = signal(false);

  // Composer de actividad
  readonly composerMode = signal<'public_response' | 'internal_note'>('public_response');
  readonly composerText = signal('');
  readonly activityFilter = signal<ActivityFilterType>('all');

  readonly request = computed<RequestItem | null>(() => {
    const currentId = this.id();
    return currentId ? this.requestsService.getRequestById(currentId) : null;
  });

  readonly collaborators: readonly CollaboratorOption[];
  readonly canManage = computed(() => this.requestsService.canManageRequests());

  readonly statusOptions: readonly SelectOption[] = [
    { value: 'RECEIVED', label: 'Recibida' },
    { value: 'IN_REVIEW', label: 'En revisión' },
    { value: 'ASSIGNED', label: 'Asignada' },
    { value: 'IN_PROGRESS', label: 'En progreso' },
    { value: 'WAITING_REQUESTER', label: 'Esperando reportante' },
    { value: 'RESOLVED', label: 'Resuelta' },
    { value: 'CLOSED', label: 'Cerrada' },
    { value: 'REJECTED', label: 'Rechazada' },
  ];

  readonly collaboratorOptions = computed<readonly SelectOption[]>(() => [
    { value: 'unassigned', label: 'Sin asignar' },
    ...this.collaborators.map((c) => ({ value: c.id, label: `${c.name} (${c.role})` })),
  ]);

  constructor(requestsService?: RequestsService, router?: Router, route?: ActivatedRoute) {
    if (requestsService) {
      this.requestsService = requestsService;
    } else {
      try {
        this.requestsService = inject(RequestsService);
      } catch {
        this.requestsService = new RequestsService();
      }
    }

    if (router) {
      this.router = router;
    } else {
      try {
        this.router = inject(Router);
      } catch {
        this.router = undefined as any;
      }
    }

    if (route) {
      this.route = route;
    } else {
      try {
        this.route = inject(ActivatedRoute, { optional: true }) ?? undefined;
      } catch {
        this.route = undefined;
      }
    }

    const routeParam = this.route?.snapshot?.paramMap?.get('id');
    if (routeParam) {
      this.id.set(routeParam);
    }

    this.collaborators = this.requestsService.collaborators;
  }

  readonly filteredActivities = computed<readonly RequestActivity[]>(() => {
    const req = this.request();
    if (!req) return [];

    const mode = this.activityFilter();
    if (mode === 'public') {
      return req.activities.filter((a) => a.type === 'public_response' || a.type === 'status_change');
    }
    if (mode === 'internal') {
      return req.activities.filter((a) => a.type === 'internal_note' || a.type === 'assignment_change' || a.type === 'converted_to_assignment');
    }
    return req.activities;
  });

  onSelectStatusChange(newStatus: string): void {
    const current = this.request();
    if (!current || current.status === newStatus) return;

    this.pendingTargetStatus.set(newStatus as RequestStatus);
    this.isStatusModalOpen.set(true);
  }

  onConfirmStatusChange(event: {
    newStatus: RequestStatus;
    rejectionReason?: string;
    resolutionNote?: string;
    comment?: string;
  }): void {
    const req = this.request();
    if (!req) return;

    this.requestsService.changeStatus(req.id, {
      newStatus: event.newStatus,
      rejectionReason: event.rejectionReason,
      resolutionNote: event.resolutionNote,
      comment: event.comment,
    });

    this.isStatusModalOpen.set(false);
  }

  onCollaboratorChange(collaboratorId: string): void {
    const req = this.request();
    if (!req) return;

    if (collaboratorId === 'unassigned') {
      return;
    }

    const collab = this.collaborators.find((c) => c.id === collaboratorId);
    if (!collab) return;

    this.requestsService.assignEmployee(req.id, {
      employeeId: collab.id,
      employeeName: collab.name,
    });
  }

  submitActivity(): void {
    const req = this.request();
    const text = this.composerText().trim();
    if (!req || !text) return;

    const ok = this.requestsService.addActivity(req.id, {
      type: this.composerMode(),
      content: text,
    });

    if (ok) {
      this.composerText.set('');
    }
  }

  openConvertModal(): void {
    this.isConvertModalOpen.set(true);
  }

  closeConvertModal(): void {
    this.isConvertModalOpen.set(false);
  }

  onConfirmConvert(dto: {
    title: string;
    collaboratorId: string;
    areaId?: string;
    estimatedMinutes: number;
    description?: string;
  }): void {
    const req = this.request();
    if (!req) return;

    const res = this.requestsService.convertToAssignment(req.id, {
      title: dto.title,
      collaboratorId: dto.collaboratorId,
      areaId: dto.areaId,
      estimatedMinutes: dto.estimatedMinutes,
      description: dto.description,
    });

    if (res) {
      this.isConvertModalOpen.set(false);
    }
  }

  getStatusMeta(status: RequestStatus) {
    return REQUEST_STATUS_MAP[status];
  }

  getCategoryLabel(category: RequestCategory | string): string {
    return (REQUEST_CATEGORY_LABELS as Record<string, string>)[category] || category;
  }

  getPriorityMeta(priority: RequestPriority | string) {
    return (REQUEST_PRIORITY_LABELS as Record<string, { label: string; variant: 'neutral' | 'info' | 'warning' | 'danger' }>)[priority] ?? {
      label: priority,
      variant: 'neutral' as const,
    };
  }

  getInitials(name: string): string {
    if (!name) return 'IN';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  }

  formatDate(isoString: string): string {
    try {
      const date = new Date(isoString);
      return new Intl.DateTimeFormat('es-CO', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(date);
    } catch {
      return isoString;
    }
  }

  formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
}
