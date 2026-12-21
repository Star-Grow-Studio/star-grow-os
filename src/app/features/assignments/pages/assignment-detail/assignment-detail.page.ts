import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DateFormatService } from '@core/preferences/date-format.service';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { IconComponent } from '@shared/components/icon/icon.component';
import type { IconName } from '@shared/components/icon/icon-registry';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import { PermissionService } from '@core/permissions/services/permission.service';
import { UserRole } from '@core/permissions/models/role.model';
import { AssignmentsService } from '../../services/assignments.service';
import {
  MAX_EVIDENCES_PER_ASSIGNMENT,
  type AddEvidenceDto,
  type AssignmentEvidence,
  type AssignmentItem,
  type AssignmentPriority,
  type AssignmentStatus,
  type CreateNonComplianceDto,
  type ReopenAssignmentDto,
  type UpdateAssignmentDto,
} from '../../models/assignment.model';
import { CameraCaptureModalComponent } from '../../components/camera-capture-modal/camera-capture-modal.component';
import { NonComplianceModalComponent } from '../../components/non-compliance-modal/non-compliance-modal.component';
import { ReopenModalComponent } from '../../components/reopen-modal/reopen-modal.component';
import { ButtonComponent } from '@shared/components/button/button.component';

export interface TimelineEvent {
  readonly id: string;
  readonly type: 'status' | 'non_compliance' | 'reopen' | 'evidence' | 'feedback' | 'task';
  readonly iconName?: IconName;
  readonly title: string;
  readonly description?: string | null;
  readonly author: string;
  readonly authorRole?: string;
  readonly timestamp: string;
  readonly badgeSeverity?: 'info' | 'success' | 'warning' | 'danger';
}

@Component({
  selector: 'sg-assignment-detail-page',
  standalone: true,
  imports: [ButtonComponent, 
    CommonModule,
    FormsModule,
    RouterLink,
    IconComponent,
    CameraCaptureModalComponent,
    NonComplianceModalComponent,
    ReopenModalComponent,
  ],
  templateUrl: './assignment-detail.page.html',
  styleUrl: './assignment-detail.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AssignmentDetailPage {
  private readonly dates = inject(DateFormatService);
  private readonly route: ActivatedRoute;
  private readonly router: Router;
  private readonly assignmentsService: AssignmentsService;
  private readonly permissionService?: PermissionService;

  readonly maxEvidences = MAX_EVIDENCES_PER_ASSIGNMENT;

  // Asignación activa reactiva
  readonly assignment = computed<AssignmentItem | null>(() => {
    const id = this.route?.snapshot?.paramMap?.get('id');
    if (!id) return null;
    return this.assignmentsService?.getAssignmentById(id) ?? null;
  });

  // Rol simulado para pruebas directas en UI (Empleado vs Administrador/Asignador)
  readonly simulatedRole = signal<UserRole | null>(null);

  readonly userRole = computed<UserRole>(() => {
    if (this.simulatedRole()) {
      return this.simulatedRole()!;
    }
    return this.permissionService?.primaryRole() ?? UserRole.TENANT_ADMIN;
  });

  /** Denominación clara y natural del rol real del usuario */
  readonly userRoleName = computed<string>(() => {
    const role = this.simulatedRole() ?? this.permissionService?.primaryRole();
    switch (role) {
      case UserRole.PLATFORM_ADMIN:
        return 'Administrador de plataforma';
      case UserRole.TENANT_ADMIN:
        return 'Administrador';
      case UserRole.OWNER:
        return 'Responsable del proyecto';
      case UserRole.EMPLOYEE:
        return 'Colaborador en campo';
      default:
        return 'Colaborador';
    }
  });

  /** `true` si la vista debe comportarse con la experiencia estricta del Empleado */
  readonly isEmployee = computed(() => this.userRole() === UserRole.EMPLOYEE);

  // Modales de operación
  readonly isCameraModalOpen = signal(false);
  readonly isNonComplianceModalOpen = signal(false);
  readonly isReopenModalOpen = signal(false);

  // Modo edición administrativa (Solo disponible para Admin o Dueño)
  readonly isEditMode = signal(false);

  // Estados de edición administrativa
  protected readonly editTitle = signal('');
  protected readonly editDescription = signal('');
  protected readonly editPriority = signal<AssignmentPriority>('Alta');
  protected readonly editStatus = signal<AssignmentStatus>('in_progress');
  protected readonly editDueDateIso = signal('');
  protected readonly editStartDateIso = signal('');
  protected readonly editCollaboratorId = signal('collab-2');
  protected readonly editEstimatedMinutes = signal<number>(120);

  // Inputs para agregar tarea asociada
  protected readonly newTaskTitle = signal('');
  protected readonly newTaskMinutes = signal<number>(60);

  // Input para agregar comentario / feedback y respuestas estilo red profesional
  protected readonly newCommentText = signal('');
  protected readonly newCommentCategory = signal<'novedad' | 'materiales' | 'acceso' | 'comentario'>('novedad');
  protected readonly activeReplyPostId = signal<string | null>(null);
  protected readonly replyDraftText = signal<string>('');

  // Mensajes de alerta y feedback contextual
  protected readonly feedbackMessage = signal<{ type: 'success' | 'error'; text: string } | null>(null);

  // Previsualización de evidencia (Lightbox)
  protected readonly previewEvidence = signal<AssignmentEvidence | null>(null);

  // Opciones de Selects para modo edición
  readonly priorityOptions: readonly SelectOption[] = [
    { value: 'Alta', label: 'Alta' },
    { value: 'Media', label: 'Media' },
    { value: 'Baja', label: 'Baja' },
  ];

  readonly statusOptions: readonly SelectOption[] = [
    { value: 'in_progress', label: 'En curso' },
    { value: 'completed', label: 'Completada' },
    { value: 'pending', label: 'Pendiente' },
    { value: 'overdue', label: 'Vencida' },
  ];

  readonly collaboratorOptions: readonly SelectOption[] = [
    { value: 'collab-2', label: 'Laura Gómez (Coordinación técnica)' },
    { value: 'collab-1', label: 'Carlos Pérez (Responsable del proyecto)' },
    { value: 'collab-3', label: 'Andrés Ruiz (Supervisión de obra)' },
  ];

  readonly completedTasksCount = computed(() => {
    const item = this.assignment();
    if (!item) return 0;
    return item.tasks.filter((t) => t.completed).length;
  });

  readonly isEvidenceLimitReached = computed(() => {
    const item = this.assignment();
    if (!item) return false;
    return item.evidences.length >= this.maxEvidences;
  });

  // Métricas de tiempo transcurrido vs estimado (con jerarquía visual y estados claros)
  readonly elapsedTimeInfo = computed(() => {
    const item = this.assignment();
    if (!item) return null;

    const estimated = item.estimatedMinutes || 120;

    const formatMins = (mins: number) => {
      if (mins < 60) return `${mins} min`;
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      return m > 0 ? `${h}h ${m}m` : `${h}h`;
    };

    if (!item.startedAt) {
      return {
        status: 'not_started' as const,
        label: 'Sin iniciar',
        statusLabel: 'Sin iniciar',
        stateMessage: 'Labor programada pendiente de inicio',
        estimatedText: `${estimated} min (${(estimated / 60).toFixed(1)}h)`,
        formattedEstimated: formatMins(estimated),
        elapsedMinutes: 0,
        elapsedText: '0 min',
        formattedElapsed: '0 min',
        percent: 0,
        clampedPercent: 0,
        differenceLabel: 'Programado',
        excessMinutes: 0,
        remainingMinutes: estimated,
      };
    }

    const start = new Date(item.startedAt).getTime();
    const end = item.completedAt ? new Date(item.completedAt).getTime() : Date.now();
    const elapsedMinutes = Math.max(1, Math.round((end - start) / (1000 * 60)));
    const percent = Math.min(200, Math.round((elapsedMinutes / estimated) * 100));

    let status: 'on_track' | 'warning' | 'exceeded' = 'on_track';
    if (percent > 100) {
      status = 'exceeded';
    } else if (percent > 85) {
      status = 'warning';
    }

    const isDone = !!item.completedAt;
    const diff = elapsedMinutes - estimated;
    const remaining = Math.max(0, estimated - elapsedMinutes);
    const excess = Math.max(0, diff);

    let statusLabel = 'A tiempo';
    let stateMessage = 'Ejecución dentro del margen de tiempo previsto';
    let differenceLabel = `${remaining} min restantes`;

    if (isDone) {
      statusLabel = diff > 0 ? 'Completado con sobretiempo' : 'Completado a tiempo';
      stateMessage = diff > 0
        ? `Finalizado superando la estimación en ${formatMins(excess)}`
        : `Finalizado eficientemente dentro del tiempo`;
      differenceLabel = diff > 0 ? `+${formatMins(excess)}` : 'A tiempo';
    } else if (status === 'exceeded') {
      statusLabel = 'Tiempo superado';
      stateMessage = `Se ha superado el tiempo estimado en ${formatMins(excess)}`;
      differenceLabel = `+${formatMins(excess)} sobre tiempo`;
    } else if (status === 'warning') {
      statusLabel = 'Próximo a vencer';
      stateMessage = 'Resta poco tiempo para alcanzar la estimación límite';
      differenceLabel = `${remaining} min restantes`;
    }

    return {
      status: isDone ? ('completed' as const) : status,
      label: isDone ? 'Labor completada' : status === 'exceeded' ? 'Tiempo superado' : 'En ejecución',
      statusLabel,
      stateMessage,
      estimatedText: `${estimated} min (${(estimated / 60).toFixed(1)}h)`,
      formattedEstimated: formatMins(estimated),
      elapsedMinutes,
      elapsedText: `${elapsedMinutes} min (${(elapsedMinutes / 60).toFixed(1)}h)`,
      formattedElapsed: formatMins(elapsedMinutes),
      percent,
      clampedPercent: Math.min(100, percent),
      differenceLabel,
      excessMinutes: excess,
      remainingMinutes: remaining,
    };
  });

  // Control de expansión progresiva del historial para evitar saturación en móvil
  readonly isTimelineExpanded = signal(false);

  toggleTimelineExpanded(): void {
    this.isTimelineExpanded.update((v) => !v);
  }

  // Línea de tiempo unificada y cronológica con iconografía consistente
  readonly timelineEvents = computed<readonly TimelineEvent[]>(() => {
    const item = this.assignment();
    if (!item) return [];

    const list: TimelineEvent[] = [];

    // 1. Historial de estados
    if (item.statusHistory) {
      for (const h of item.statusHistory) {
        list.push({
          id: h.id,
          type: 'status',
          iconName: h.newStatus === 'completed' ? 'check-circle' : 'refresh',
          title: `Estado: ${this.formatStatus(h.newStatus)}`,
          description: h.note,
          author: h.changedByName,
          timestamp: h.createdAt,
          badgeSeverity: h.newStatus === 'completed' ? 'success' : h.newStatus === 'overdue' ? 'danger' : 'info',
        });
      }
    }

    // 2. Incumplimientos
    if (item.nonCompliances) {
      for (const nc of item.nonCompliances) {
        list.push({
          id: nc.id,
          type: 'non_compliance',
          iconName: 'alert',
          title: `Incumplimiento detectado: ${nc.title}`,
          description: `${nc.description}${nc.correctiveAction ? ' | Corrección: ' + nc.correctiveAction : ''}`,
          author: nc.reportedByName || 'Supervisor',
          timestamp: nc.detectedAt || nc.createdAt,
          badgeSeverity: 'danger',
        });
      }
    }

    // 3. Evidencias fotográficas
    for (const ev of item.evidences) {
      list.push({
        id: ev.id,
        type: 'evidence',
        iconName: 'camera',
        title: `Evidencia fotográfica adjunta: ${ev.fileName}`,
        description: ev.latitude ? `Coordenadas GPS: ${ev.latitude.toFixed(5)}, ${ev.longitude?.toFixed(5)}` : null,
        author: ev.uploadedBy,
        timestamp: ev.capturedAt || ev.createdAt,
        badgeSeverity: 'info',
      });
    }

    // 4. Comentarios y feedbacks
    if (item.feedbacks) {
      for (const fb of item.feedbacks) {
        list.push({
          id: fb.id,
          type: 'feedback',
          iconName: 'message',
          title: `Novedad reportada (${fb.category || 'general'})`,
          description: fb.comment,
          author: `${fb.authorName}${fb.authorRole ? ' (' + fb.authorRole + ')' : ''}`,
          timestamp: fb.createdAt,
          badgeSeverity: 'warning',
        });
      }
    }

    // Ordenar cronológicamente descendente (más recientes arriba)
    return list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  });

  readonly visibleTimelineEvents = computed<readonly TimelineEvent[]>(() => {
    const all = this.timelineEvents();
    if (this.isTimelineExpanded() || all.length <= 3) {
      return all;
    }
    return all.slice(0, 3);
  });

  formatEstimatedMinutes(minutes?: number | null): string {
    const m = minutes || 120;
    if (m < 60) return `${m} min`;
    const hours = Math.floor(m / 60);
    const rem = m % 60;
    return rem > 0 ? `${hours}h ${rem}m (${m} min)` : `${hours}h (${m} min)`;
  }

  constructor(
    service?: AssignmentsService,
    router?: Router,
    route?: ActivatedRoute,
    permissionService?: PermissionService,
  ) {
    this.assignmentsService = service ?? inject(AssignmentsService);
    this.router = router ?? inject(Router);
    this.route = route ?? inject(ActivatedRoute);

    if (permissionService) {
      this.permissionService = permissionService;
    } else {
      try {
        this.permissionService = inject(PermissionService, { optional: true }) ?? undefined;
      } catch {
        this.permissionService = undefined;
      }
    }

    // Si viene con query param ?role=employee o ?role=admin
    const roleParam = this.route?.snapshot?.queryParamMap?.get('role');
    if (roleParam === 'employee') {
      this.simulatedRole.set(UserRole.EMPLOYEE);
    } else if (roleParam === 'admin') {
      this.simulatedRole.set(UserRole.TENANT_ADMIN);
    }

    // Si viene con query param ?edit=true y es admin, activar modo edición
    const editParam = this.route?.snapshot?.queryParamMap?.get('edit');
    if (editParam === 'true' && !this.isEmployee()) {
      this.enableEditMode();
    }
  }

  // --- Alternar Rol para Pruebas UX ---
  toggleSimulatedRole(role: UserRole | 'EMPLOYEE' | 'TENANT_ADMIN'): void {
    const resolvedRole =
      typeof role === 'string'
        ? role === 'EMPLOYEE'
          ? UserRole.EMPLOYEE
          : UserRole.TENANT_ADMIN
        : role;
    this.simulatedRole.set(resolvedRole);
    if (resolvedRole === UserRole.EMPLOYEE) {
      this.isEditMode.set(false);
    }
  }

  // --- Flujo Operativo del Empleado ---

  /** Inicia la ejecución de la asignación en campo */
  onStartExecution(): void {
    const item = this.assignment();
    if (!item) return;

    this.assignmentsService.startAssignment(item.id);
    this.feedbackMessage.set({
      type: 'success',
      text: '¡Asignación iniciada! Se ha registrado el inicio en la bitácora.',
    });
  }

  /** Completa la labor cuando las tareas han finalizado */
  onCompleteAssignment(): void {
    const item = this.assignment();
    if (!item) return;

    this.assignmentsService.completeAssignment(item.id);
    this.feedbackMessage.set({
      type: 'success',
      text: '¡Asignación completada con éxito!',
    });
  }

  /** Abre el modal de captura directa con la cámara (sin selector de archivos) */
  openCameraCapture(): void {
    const item = this.assignment();
    if (!item) return;

    if (this.isEvidenceLimitReached()) {
      this.feedbackMessage.set({
        type: 'error',
        text: `Se ha alcanzado el límite de ${this.maxEvidences} fotos. Elimina una para capturar otra.`,
      });
      return;
    }

    this.isCameraModalOpen.set(true);
  }

  /** Recibe la evidencia capturada directamente por la cámara */
  onEvidenceCaptured(dto: AddEvidenceDto): void {
    const result = this.assignmentsService.addEvidence(dto);
    if (result.success) {
      this.feedbackMessage.set({
        type: 'success',
        text: 'Fotografía y metadatos de obra guardados correctamente.',
      });
    } else {
      this.feedbackMessage.set({
        type: 'error',
        text: result.message || 'No fue posible guardar la evidencia.',
      });
    }
  }

  // --- Comentarios y Novedades (tabla feedback estilo feed profesional) ---
  onQuickCategorySelected(cat: 'novedad' | 'materiales' | 'acceso' | 'comentario'): void {
    this.newCommentCategory.set(cat);
  }

  onSubmitComment(): void {
    const item = this.assignment();
    if (!item) return;

    const text = this.newCommentText().trim();
    if (!text) return;

    this.assignmentsService.addFeedback({
      assignmentId: item.id,
      comment: text,
      category: this.newCommentCategory(),
    });

    this.newCommentText.set('');
    this.feedbackMessage.set({
      type: 'success',
      text: 'Publicación de novedad registrada y notificada a los participantes.',
    });
  }

  toggleReplyInput(postId: string): void {
    if (this.activeReplyPostId() === postId) {
      this.activeReplyPostId.set(null);
      this.replyDraftText.set('');
    } else {
      this.activeReplyPostId.set(postId);
      this.replyDraftText.set('');
    }
  }

  onSubmitReply(feedbackId: string): void {
    const item = this.assignment();
    if (!item) return;

    const text = this.replyDraftText().trim();
    if (!text) return;

    const authorName = this.isEmployee() ? item.collaboratorName : 'Supervisor de Obra';
    const authorRole = this.isEmployee() ? (item.collaboratorRole || 'Colaborador') : 'Supervisión';

    this.assignmentsService.addFeedbackReply(
      {
        assignmentId: item.id,
        feedbackId,
        comment: text,
      },
      authorName,
      authorRole
    );

    this.activeReplyPostId.set(null);
    this.replyDraftText.set('');
    this.feedbackMessage.set({
      type: 'success',
      text: 'Respuesta añadida a la conversación.',
    });
  }

  /**
   * Genera iniciales limpias y deterministas para el avatar
   * Regla: Primer nombre y primer apellido; si solo hay una palabra, las primeras dos letras.
   * Sin fotos falsas ni emojis.
   */
  getUserInitials(name?: string | null): string {
    if (!name) return 'CO';
    const clean = name.trim().replace(/\s+/g, ' ');
    if (!clean) return 'CO';
    const parts = clean.split(' ').filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return clean.slice(0, 2).toUpperCase();
  }

  getCategoryLabel(category?: string | null): string {
    switch (category) {
      case 'materiales':
        return 'Falta de materiales';
      case 'acceso':
        return 'Área bloqueada / Acceso';
      case 'novedad':
        return 'Novedad en sitio';
      default:
        return 'Observación';
    }
  }

  getCategoryIcon(category?: string | null): IconName {
    switch (category) {
      case 'materiales':
        return 'box';
      case 'acceso':
        return 'lock';
      case 'novedad':
        return 'info-circle';
      default:
        return 'message-circle';
    }
  }

  // --- Flujo del Asignador / Administrador ---
  openNonComplianceModal(): void {
    this.isNonComplianceModalOpen.set(true);
  }

  onRegisterNonCompliance(dto: CreateNonComplianceDto): void {
    const nc = this.assignmentsService.markNonCompliance(dto);
    if (nc) {
      this.feedbackMessage.set({
        type: 'error',
        text: 'Incumplimiento formal registrado y notificado a los involucrados.',
      });
    }
  }

  openReopenModal(): void {
    this.isReopenModalOpen.set(true);
  }

  onConfirmReopen(dto: ReopenAssignmentDto): void {
    const reopened = this.assignmentsService.reopenAssignment(dto);
    if (reopened) {
      this.feedbackMessage.set({
        type: 'success',
        text: 'Asignación reabierta satisfactoriamente. Se notificó al colaborador.',
      });
    }
  }

  // --- Edición Administrativa ---
  enableEditMode(): void {
    if (this.isEmployee()) return; // Restricción estricta

    const item = this.assignment();
    if (item) {
      this.editTitle.set(item.title);
      this.editDescription.set(item.description || '');
      this.editPriority.set(item.priority);
      this.editStatus.set(item.status);
      this.editDueDateIso.set(item.dueDateIso);
      this.editStartDateIso.set(item.startDateIso || '');
      this.editCollaboratorId.set(item.collaboratorId);
      this.editEstimatedMinutes.set(item.estimatedMinutes || 120);
      this.isEditMode.set(true);
      this.feedbackMessage.set(null);
    }
  }

  cancelEditMode(): void {
    this.isEditMode.set(false);
    this.feedbackMessage.set(null);
  }

  saveEdits(): void {
    if (this.isEmployee()) return; // Restricción estricta

    const item = this.assignment();
    if (!item) return;

    const title = this.editTitle().trim();
    if (!title) {
      this.feedbackMessage.set({ type: 'error', text: 'El título no puede estar vacío.' });
      return;
    }

    const dto: UpdateAssignmentDto = {
      title,
      description: this.editDescription().trim(),
      priority: this.editPriority(),
      status: this.editStatus(),
      dueDateIso: this.editDueDateIso(),
      startDateIso: this.editStartDateIso(),
      collaboratorId: this.editCollaboratorId(),
      estimatedMinutes: this.editEstimatedMinutes(),
    };

    const updated = this.assignmentsService.updateAssignment(item.id, dto);
    if (updated) {
      this.isEditMode.set(false);
      this.feedbackMessage.set({ type: 'success', text: 'Asignación actualizada correctamente.' });
    }
  }

  // --- Tareas Asociadas ---
  onToggleTask(taskId: string): void {
    const item = this.assignment();
    if (!item) return;
    this.assignmentsService.toggleTask(item.id, taskId);
  }

  onAddTask(): void {
    if (this.isEmployee()) return; // Solo administradores agregan tareas base

    const item = this.assignment();
    if (!item) return;

    const title = this.newTaskTitle().trim();
    if (!title) return;

    this.assignmentsService.addTask({
      assignmentId: item.id,
      title,
      estimatedMinutes: this.newTaskMinutes() || 60,
    });

    this.newTaskTitle.set('');
    this.feedbackMessage.set({ type: 'success', text: 'Tarea asociada añadida con éxito.' });
  }

  onRemoveTask(taskId: string): void {
    if (this.isEmployee()) return; // Solo administradores eliminan tareas

    const item = this.assignment();
    if (!item) return;
    this.assignmentsService.removeTask(item.id, taskId);
  }

  // --- Evidencias: Eliminación y Lightbox ---
  onRemoveEvidence(evidenceId: string): void {
    const item = this.assignment();
    if (!item) return;
    this.assignmentsService.removeEvidence(item.id, evidenceId);
    this.feedbackMessage.set({ type: 'success', text: 'Fotografía eliminada.' });
  }

  openPreview(evidence: AssignmentEvidence): void {
    this.previewEvidence.set(evidence);
  }

  closePreview(): void {
    this.previewEvidence.set(null);
  }

  // --- Formateadores de Apoyo ---
  protected formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    const mb = bytes / (1024 * 1024);
    if (mb >= 1) return `${mb.toFixed(1)} MB`;
    return `${Math.round(bytes / 1024)} KB`;
  }

  protected formatStatus(status: AssignmentStatus): string {
    const map: Record<AssignmentStatus, string> = {
      in_progress: 'En curso',
      completed: 'Completada',
      pending: 'Pendiente',
      overdue: 'Vencida',
      stand_by: 'En espera',
      cancelled: 'Cancelada',
    };
    return map[status] || status;
  }

  protected formatTimestamp(iso: string): string {
    try {
      const date = new Date(iso);
      return this.dates.dateTime(date);
    } catch {
      return iso;
    }
  }
}
