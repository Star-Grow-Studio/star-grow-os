import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter, switchMap } from 'rxjs';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';

import { IconComponent } from '@shared/components/icon/icon.component';
import { BadgeComponent } from '@shared/components/badge/badge.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import { RequestsService } from '../../services/requests.service';
import type {
  ConvertToAssignmentDto,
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
import { ButtonComponent } from '@shared/components/button/button.component';
import { PhotoStripComponent } from '@shared/components/photo-strip/photo-strip.component';

export type ActivityFilterType = 'all' | 'public' | 'internal';

@Component({
  selector: 'sg-request-detail-page',
  standalone: true,
  imports: [PhotoStripComponent, ButtonComponent, 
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
  private readonly requestsService = inject(RequestsService);
  private readonly route = inject(ActivatedRoute);

  // Signal del ID de solicitud (/app/novedades/:id)
  readonly id = signal(this.route.snapshot.paramMap.get('id') ?? '');
  readonly loading = signal(true);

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

  readonly collaborators = this.requestsService.collaborators;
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
    ...this.collaborators().map((c) => ({ value: c.id, label: c.name })),
  ]);

  constructor() {
    this.requestsService.loadCollaborators();
    this.requestsService.loadOne(this.id()).subscribe(() => this.loading.set(false));
    this.requestsService
      .changes()
      .pipe(
        filter((c) => c.type === 'connected' || c.requestId === this.id()),
        switchMap(() => this.requestsService.loadOne(this.id())),
        takeUntilDestroyed(),
      )
      .subscribe();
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

    const collab = this.collaborators().find((c) => c.id === collaboratorId);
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

    this.requestsService
      .addActivity(req.id, { type: this.composerMode(), content: text })
      .subscribe((ok) => {
        if (ok) this.composerText.set('');
      });
  }

  openConvertModal(): void {
    this.isConvertModalOpen.set(true);
  }

  closeConvertModal(): void {
    this.isConvertModalOpen.set(false);
  }

  onConfirmConvert(dto: ConvertToAssignmentDto): void {
    const req = this.request();
    if (!req) return;

    this.requestsService.convertToAssignment(req.id, dto).subscribe((ok) => {
      if (ok) this.isConvertModalOpen.set(false);
    });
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
