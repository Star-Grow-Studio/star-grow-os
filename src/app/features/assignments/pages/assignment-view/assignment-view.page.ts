import { currentPosition, type DevicePosition } from '@shared/utils/position.util';
import { DateFormatService } from '@core/preferences/date-format.service';
import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable, distinctUntilChanged, filter, map, switchMap, tap } from 'rxjs';

import { SessionService } from '@core/auth/services/session.service';
import { UserRole } from '@core/permissions/models/role.model';
import { PermissionService } from '@core/permissions/services/permission.service';
import { SelectComponent } from '@shared/components/select/select.component';
import { DropdownComponent, DropdownTriggerDirective } from '@shared/components/dropdown/dropdown.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import type { IconName } from '@shared/components/icon/icon-registry';

import { FieldCameraComponent } from '../../components/field-camera/field-camera.component';
import { CancelModalComponent } from '../../components/cancel-modal/cancel-modal.component';
import { NonComplianceModalComponent } from '../../components/non-compliance-modal/non-compliance-modal.component';
import { ReopenModalComponent } from '../../components/reopen-modal/reopen-modal.component';
import {
  MAX_EVIDENCES_PER_ASSIGNMENT,
  MIN_EVIDENCES_PER_ASSIGNMENT,
  type CreateNonComplianceDto,
  type ReopenAssignmentDto,
} from '../../models/assignment.model';
import {
  AssignmentsApiService,
  statusLabel,
  type Assignment,
  type AssignmentHistory,
  type Assignee,
  type Evidence,
  type FeedbackCategory,
  type FeedbackPost,
  type PhotoCapture,
} from '../../services/assignments-api.service';
import { DateFieldComponent } from '@shared/components/date-field/date-field.component';
import { ButtonComponent } from '@shared/components/button/button.component';
import { PhotoStripComponent, type StripPhoto } from '@shared/components/photo-strip/photo-strip.component';
import { NumberFieldComponent } from '@shared/components/number-field/number-field.component';

interface TimelineEvent {
  readonly id: string;
  readonly iconName: IconName;
  readonly title: string;
  readonly description?: string;
  readonly author: string;
  readonly timestamp: string;
  readonly badgeSeverity: 'info' | 'success' | 'warning' | 'danger';
}

type EvidencePhoto = Evidence & { readonly latitude?: number; readonly longitude?: number };

/** Detalle en vivo. Las acciones de ejecución solo las tiene el colaborador asignado. */
@Component({
  selector: 'sg-assignment-view',
  standalone: true,
  imports: [NumberFieldComponent, PhotoStripComponent, ButtonComponent, DateFieldComponent, 
    CommonModule,
    RouterLink,
    IconComponent,
    FieldCameraComponent,
    NonComplianceModalComponent,
    ReopenModalComponent,
    CancelModalComponent,
    SelectComponent,
    DropdownComponent,
    DropdownTriggerDirective,
  ],
  templateUrl: './assignment-view.page.html',
  styleUrl: '../assignment-detail/assignment-detail.page.scss',
  styles: `
    :host button:disabled { opacity: 0.55; cursor: not-allowed; }
    .non-compliance-alert--reopened { background: var(--color-info-soft, rgba(59, 130, 246, 0.1)); }
    .non-compliance-alert--reopened .non-compliance-alert__icon,
    .non-compliance-alert--reopened .non-compliance-alert__title { color: var(--color-info); }
    .non-compliance-alert--cancelled { background: var(--color-surface-muted); }
    .non-compliance-alert--cancelled .non-compliance-alert__icon,
    .non-compliance-alert--cancelled .non-compliance-alert__title { color: inherit; }
    .asg-menu { display: flex; flex-direction: column; gap: 2px; }
    .asg-menu__item {
      display: flex; align-items: center; gap: 10px; width: 100%; min-height: 44px; padding: 0 12px;
      border: 0; border-radius: var(--radius-sm); background: none; color: var(--color-text-strong);
      font-family: inherit; font-size: 13px; font-weight: 500; text-align: left; white-space: nowrap; cursor: pointer;
    }
    .asg-menu__item:hover, .asg-menu__item:focus-visible { background: var(--color-surface-muted); }
    .asg-menu__item--danger { color: var(--color-danger); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AssignmentViewPage {
  private readonly dates = inject(DateFormatService);
  private readonly service = inject(AssignmentsApiService);
  private readonly session = inject(SessionService);
  private readonly permissions = inject(PermissionService);

  protected readonly statusLabel = statusLabel;
  protected readonly maxEvidences = computed(
    () => this.assignment()?.rules?.maxEvidences ?? MAX_EVIDENCES_PER_ASSIGNMENT,
  );
  protected readonly minEvidences = computed(
    () => this.assignment()?.rules?.minEvidences ?? MIN_EVIDENCES_PER_ASSIGNMENT,
  );
  protected readonly evidenceSlots = computed(() => Array.from({ length: this.maxEvidences() }, (_, i) => i + 1));
  protected readonly assignment = signal<Assignment | null>(null);
  protected readonly evidences = signal<readonly EvidencePhoto[]>([]);
  protected readonly requestPhotos = signal<readonly StripPhoto[]>([]);
  protected readonly notFound = signal(false);
  protected readonly busy = signal(false);
  protected readonly cameraOpen = signal(false);
  protected readonly cameraUploadError = signal<string | null>(null);
  protected readonly feedbackMessage = signal<{ type: 'success' | 'error'; text: string } | null>(null);
  protected readonly previewEvidence = signal<EvidencePhoto | null>(null);
  protected readonly isTimelineExpanded = signal(false);

  protected readonly feedbacks = signal<readonly FeedbackPost[]>([]);
  protected readonly publishing = signal(false);
  protected readonly newCommentText = signal('');
  protected readonly newCommentCategory = signal<FeedbackCategory>('novedad');
  protected readonly activeReplyPostId = signal<string | null>(null);
  protected readonly replyDraftText = signal('');
  private readonly composer = viewChild<ElementRef<HTMLTextAreaElement>>('feedComposerTextarea');

  protected readonly isEmployee = computed(() => this.permissions.primaryRole() === UserRole.EMPLOYEE);
  protected readonly userRoleName = computed(() => {
    switch (this.permissions.primaryRole()) {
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

  protected readonly canManage = this.permissions.hasBackendPermission('assignments:create');
  protected readonly history = signal<AssignmentHistory>({ nonCompliances: [], reopenings: [], changes: [] });
  /** Copia editable; `null` fuera del modo edición. */
  protected readonly draft = signal<Draft | null>(null);
  protected readonly assignees = signal<readonly Assignee[]>([]);
  protected readonly newTaskTitle = signal('');
  protected readonly cancelModalOpen = signal(false);
  protected readonly priorityOptions = ['Alta', 'Media', 'Baja'].map((value) => ({ value, label: value }));
  protected readonly canEdit = computed(() => {
    const status = this.assignment()?.status;
    return this.canManage && (status === 'pending' || status === 'in_progress');
  });
  protected readonly assigneeOptions = computed(() => {
    const options = this.assignees().map((p) => ({ value: p.userId, label: p.name }));
    const item = this.assignment();
    // El responsable actual puede haber quedado inactivo.
    if (item && !options.some((o) => o.value === item.assigneeId)) {
      options.unshift({ value: item.assigneeId, label: item.assigneeName });
    }
    return options;
  });
  protected readonly cancellation = computed(() =>
    this.assignment()?.status === 'cancelled'
      ? this.history().changes.find((c) => c.action === 'assignment.cancelled')
      : undefined,
  );
  protected readonly nonComplianceModalOpen = signal(false);
  protected readonly reopenModalOpen = signal(false);
  protected readonly openNonCompliance = computed(() =>
    this.history().nonCompliances.find((n) => !n.resolvedAt),
  );
  /** La subsanación pendiente con la fecha más próxima. */
  protected readonly correction = computed(() => {
    const date = this.history()
      .nonCompliances.filter((n) => !n.resolvedAt && n.dueDate)
      .map((n) => n.dueDate!)
      .sort()[0];
    // `en-CA` da `YYYY-MM-DD`; el día cambia según Colombia, como en el servidor.
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
    return date ? { date, overdue: date < today } : null;
  });
  protected readonly activeReopening = computed(() => {
    const item = this.assignment();
    if (!item || item.status === 'completed' || item.status === 'cancelled' || item.hasNonCompliance || item.overdue) {
      return null;
    }
    return this.history().reopenings[0] ?? null;
  });
  protected readonly canReopen = computed(() => {
    const item = this.assignment();
    return (
      this.canManage &&
      !!item &&
      (item.status === 'completed' || item.status === 'cancelled' || item.overdue || item.hasNonCompliance)
    );
  });
  protected readonly userName = computed(() => {
    const user = this.session.user();
    return user ? `${user.firstName} ${user.lastName}` : '';
  });
  protected readonly canPost = computed(
    () => this.isMine() || this.permissions.hasBackendPermission('assignments:create'),
  );
  protected readonly isMine = computed(() => this.assignment()?.assigneeId === this.session.user()?.id);
  protected readonly working = computed(() => this.isMine() && this.assignment()?.status === 'in_progress');
  protected readonly isEvidenceLimitReached = computed(() => this.evidences().length >= this.maxEvidences());
  protected readonly canCapture = computed(() => this.working() && !this.isEvidenceLimitReached());
  protected readonly completedTasksCount = computed(
    () => this.assignment()?.tasks.filter((t) => t.completed).length ?? 0,
  );

  // Métricas de tiempo transcurrido vs estimado (con jerarquía visual y estados claros)
  protected readonly elapsedTimeInfo = computed(() => {
    const item = this.assignment();
    if (!item) return null;

    const estimated = item.estimatedMinutes || 120;

    const formatMins = (mins: number) => {
      if (mins < 60) return `${mins} min`;
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      return m > 0 ? `${h}h ${m}m` : `${h}h`;
    };

    const startedAt =
      item.startedAt && item.reopenedAt && item.reopenedAt > item.startedAt ? item.reopenedAt : item.startedAt;
    if (!startedAt) {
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

    const start = new Date(startedAt).getTime();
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

  protected readonly timelineEvents = computed<readonly TimelineEvent[]>(() => {
    const item = this.assignment();
    if (!item) return [];

    const events: TimelineEvent[] = [
      {
        id: 'created',
        iconName: 'clipboard',
        title: 'Asignación creada',
        author: item.createdByName,
        timestamp: item.createdAt,
        badgeSeverity: 'info',
      },
      ...this.evidences().map(
        (photo, index): TimelineEvent => ({
          id: photo.id,
          iconName: 'camera',
          title: `Evidencia fotográfica ${index + 1}`,
          description: `A ${photo.metadata['distanceMeters']} m del proyecto`,
          author: item.assigneeName,
          timestamp: photo.createdAt,
          badgeSeverity: 'info',
        }),
      ),
      ...this.feedbacks().map(
        (post): TimelineEvent => ({
          id: post.id,
          iconName: 'message',
          title: `Novedad reportada: ${this.getCategoryLabel(post.category)}`,
          description: post.comment,
          author: post.authorName,
          timestamp: post.createdAt,
          badgeSeverity: 'warning',
        }),
      ),
      ...this.history().nonCompliances.map(
        (n): TimelineEvent => ({
          id: n.id,
          iconName: 'alert',
          title: `Incumplimiento detectado: ${n.title}`,
          description: [
            n.description,
            n.correctiveAction && `Corrección: ${n.correctiveAction}`,
            n.dueDate && `Subsanar antes del ${n.dueDate}`,
          ]
            .filter(Boolean)
            .join(' | '),
          author: n.reportedByName ?? 'Sistema',
          timestamp: n.detectedAt,
          badgeSeverity: 'danger',
        }),
      ),
      ...this.history().reopenings.map(
        (r): TimelineEvent => ({
          id: r.id,
          iconName: 'refresh',
          title: `Reabierta · nueva fecha límite ${r.newDueDate}`,
          description: r.reason,
          author: r.reopenedByName,
          timestamp: r.createdAt,
          badgeSeverity: 'warning',
        }),
      ),
      ...this.history().changes.map(
        (c): TimelineEvent => ({
          id: c.id,
          ...describeChange(c),
          author: c.actorName,
          timestamp: c.createdAt,
        }),
      ),
      // Finalizaciones anteriores a una reapertura.
      ...this.history()
        .reopenings.filter((r) => r.previousCompletedAt)
        .map(
          (r): TimelineEvent => ({
            id: `completed-${r.id}`,
            iconName: 'check-circle',
            title: 'Estado: Completada',
            author: item.assigneeName,
            timestamp: r.previousCompletedAt!,
            badgeSeverity: 'success',
          }),
        ),
    ];
    if (item.startedAt) {
      events.push({
        id: 'started',
        iconName: 'refresh',
        title: 'Estado: En curso',
        author: item.assigneeName,
        timestamp: item.startedAt,
        badgeSeverity: 'info',
      });
    }
    if (item.completedAt) {
      events.push({
        id: 'completed',
        iconName: 'check-circle',
        title: 'Estado: Completada',
        author: item.assigneeName,
        timestamp: item.completedAt,
        badgeSeverity: 'success',
      });
    }
    return events.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
  });

  protected readonly visibleTimelineEvents = computed(() =>
    this.isTimelineExpanded() ? this.timelineEvents() : this.timelineEvents().slice(0, 3),
  );

  private id = '';
  private editRequested = false;

  constructor() {
    const route = inject(ActivatedRoute);
    // El lápiz del listado abre directamente en modo edición.
    this.editRequested = route.snapshot.queryParamMap.get('edit') === 'true';
    route
      .paramMap.pipe(
        map((params) => params.get('id') ?? ''),
        distinctUntilChanged(),
        tap((id) => {
          this.id = id;
          this.assignment.set(null);
          this.evidences.set([]);
          this.feedbacks.set([]);
          this.history.set({ nonCompliances: [], reopenings: [], changes: [] });
          this.draft.set(null);
          this.newTaskTitle.set('');
          this.newCommentText.set('');
          this.activeReplyPostId.set(null);
          this.notFound.set(false);
          this.load();
        }),
        switchMap((id) =>
          this.service.changes().pipe(filter((c) => c.type === 'connected' || c.assignmentId === id)),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.load());
  }

  protected onStartExecution(): void {
    const id = this.id;
    this.run(
      this.located(this.assignment()?.rules?.requireLocationToStart, (at) => this.service.start(id, at)),
      '¡Asignación iniciada!',
    );
  }

  protected onCompleteAssignment(): void {
    const id = this.id;
    this.run(
      this.located(this.assignment()?.rules?.requireLocationToComplete, (at) => this.service.complete(id, at)),
      '¡Asignación completada con éxito!',
    );
  }

  /** Pide el GPS antes de la acción solo si la empresa lo exige. */
  private located(
    required: boolean | undefined,
    action: (position?: DevicePosition) => Observable<Assignment>,
  ): Observable<Assignment> {
    return required ? currentPosition().pipe(switchMap(action)) : action();
  }

  protected onToggleTask(taskId: string, completed: boolean): void {
    if (!this.working() || this.busy()) return;
    this.run(this.service.toggleTask(this.id, taskId, completed));
  }

  protected openCameraCapture(): void {
    this.cameraUploadError.set(null);
    this.cameraOpen.set(true);
  }

  protected upload(photo: PhotoCapture): void {
    this.busy.set(true);
    this.cameraUploadError.set(null);
    this.service.addEvidence(this.id, photo).subscribe({
      next: () => {
        this.busy.set(false);
        this.cameraOpen.set(false);
        this.feedbackMessage.set({ type: 'success', text: 'Fotografía guardada.' });
        this.load();
      },
      error: (error: { userMessage?: string }) => {
        this.busy.set(false);
        this.cameraUploadError.set(error.userMessage ?? 'No se pudo subir la foto.');
      },
    });
  }

  protected onRegisterNonCompliance({ assignmentId: _, ...body }: CreateNonComplianceDto): void {
    this.feedbackMessage.set(null);
    this.service.registerNonCompliance(this.id, body).subscribe({
      next: (history) => {
        this.history.set(history);
        this.feedbackMessage.set({ type: 'success', text: 'Incumplimiento registrado y notificado.' });
        this.load();
      },
      error: (error: { userMessage?: string }) =>
        this.feedbackMessage.set({ type: 'error', text: error.userMessage ?? 'No se pudo registrar.' }),
    });
  }

  protected onConfirmReopen(dto: ReopenAssignmentDto): void {
    this.run(
      this.service.reopen(this.id, {
        reason: dto.reason,
        dueDate: dto.newDueDateIso,
        estimatedMinutes: dto.newEstimatedMinutes,
      }),
      'Asignación reabierta. Se notificó al colaborador.',
      () => this.load(),
    );
  }

  protected enableEditMode(): void {
    const item = this.assignment();
    if (!item || !this.canEdit()) return;
    this.feedbackMessage.set(null);
    this.draft.set({
      assigneeId: item.assigneeId,
      title: item.title,
      description: item.description ?? '',
      priority: item.priority,
      startDate: item.startDate ?? '',
      dueDate: item.dueDate,
      estimatedMinutes: item.estimatedMinutes,
    });
    this.service.assignees().subscribe((people) => this.assignees.set(people));
  }

  protected patchDraft(changes: Partial<Draft>): void {
    this.draft.update((draft) => draft && { ...draft, ...changes });
  }

  protected saveEdits(): void {
    const form = this.draft();
    if (!form) return;
    if (form.title.trim().length < 2 || !form.dueDate) {
      this.feedbackMessage.set({ type: 'error', text: 'El título y la fecha límite son obligatorios.' });
      return;
    }
    this.busy.set(true);
    this.feedbackMessage.set(null);
    this.service
      .update(this.id, {
        ...form,
        title: form.title.trim(),
        startDate: form.startDate || undefined,
        estimatedMinutes: form.estimatedMinutes ?? undefined,
      })
      .subscribe({
        next: (assignment) => {
          this.busy.set(false);
          this.draft.set(null);
          this.assignment.set(assignment);
          this.feedbackMessage.set({ type: 'success', text: 'Asignación actualizada correctamente.' });
          this.load();
        },
        // Se conserva lo escrito para corregirlo.
        error: (error: { userMessage?: string }) => {
          this.busy.set(false);
          this.feedbackMessage.set({ type: 'error', text: error.userMessage ?? 'No se pudo guardar el cambio.' });
        },
      });
  }

  protected onCancelAssignment(reason: string): void {
    this.run(this.service.cancel(this.id, reason), 'Asignación cancelada.', () => this.load());
  }

  protected onAddTask(): void {
    const title = this.newTaskTitle().trim();
    if (!title || this.busy()) return;
    this.run(this.service.addTask(this.id, title), undefined, () => {
      this.newTaskTitle.set('');
      this.load();
    });
  }

  protected onRemoveTask(taskId: string): void {
    this.run(this.service.removeTask(this.id, taskId), undefined, () => this.load());
  }

  protected onSubmitComment(): void {
    const comment = this.newCommentText().trim();
    if (!comment) return;
    this.send(this.service.publish(this.id, this.newCommentCategory(), comment), () =>
      this.newCommentText.set(''),
    );
  }

  protected toggleReplyInput(postId: string): void {
    this.activeReplyPostId.update((current) => (current === postId ? null : postId));
    this.replyDraftText.set('');
  }

  protected onSubmitReply(postId: string): void {
    const comment = this.replyDraftText().trim();
    if (!comment) return;
    this.send(this.service.reply(this.id, postId, comment), () => {
      this.activeReplyPostId.set(null);
      this.replyDraftText.set('');
    });
  }

  protected focusComposer(): void {
    this.composer()?.nativeElement.focus();
  }

  protected getUserInitials(name: string): string {
    const [first = '', second] = name.trim().split(/\s+/);
    return (second ? first.charAt(0) + second.charAt(0) : first.slice(0, 2)).toUpperCase() || 'CO';
  }

  protected getCategoryLabel(category: FeedbackCategory): string {
    return { novedad: 'Novedad en sitio', acceso: 'Área bloqueada / Acceso', comentario: 'Observación' }[category];
  }

  protected getCategoryIcon(category: FeedbackCategory): IconName {
    return ({ novedad: 'info-circle', acceso: 'lock', comentario: 'message-circle' } as const)[category];
  }

  protected openPreview(photo: EvidencePhoto): void {
    this.previewEvidence.set(photo);
  }

  protected closePreview(): void {
    this.previewEvidence.set(null);
  }

  protected toggleTimelineExpanded(): void {
    this.isTimelineExpanded.update((expanded) => !expanded);
  }

  protected formatEstimatedMinutes(minutes: number | null): string {
    if (!minutes) return 'Sin estimar';
    if (minutes < 60) return `${minutes} min`;
    const rest = minutes % 60;
    return `${Math.floor(minutes / 60)}h${rest ? ` ${rest}m` : ''} (${minutes} min)`;
  }

  protected formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    const mb = bytes / (1024 * 1024);
    if (mb >= 1) return `${mb.toFixed(1)} MB`;
    return `${Math.round(bytes / 1024)} KB`;
  }

  protected formatTimestamp(iso: string): string {
    try {
      const date = new Date(iso);
      return this.dates.dateTime(date);
    } catch {
      return iso;
    }
  }

  private run(action: Observable<Assignment>, success?: string, done?: () => void): void {
    this.busy.set(true);
    this.feedbackMessage.set(null);
    action.subscribe({
      next: (assignment) => {
        this.busy.set(false);
        this.assignment.set(assignment);
        if (success) this.feedbackMessage.set({ type: 'success', text: success });
        done?.();
      },
      error: (error: { userMessage?: string }) => {
        this.busy.set(false);
        this.feedbackMessage.set({ type: 'error', text: error.userMessage ?? 'No se pudo guardar el cambio.' });
        this.load();
      },
    });
  }

  private send(action: Observable<FeedbackPost[]>, done: () => void): void {
    if (this.publishing()) return;
    this.publishing.set(true);
    this.feedbackMessage.set(null);
    action.subscribe({
      next: (posts) => {
        this.publishing.set(false);
        this.feedbacks.set(posts);
        done();
      },
      error: (error: { userMessage?: string }) => {
        this.publishing.set(false);
        this.feedbackMessage.set({ type: 'error', text: error.userMessage ?? 'No se pudo publicar.' });
      },
    });
  }

  private load(): void {
    const id = this.id;
    this.service.requestPhotos(id).subscribe({
      next: (photos) => id === this.id && this.requestPhotos.set(photos),
      error: () => undefined,
    });
    this.service.history(id).subscribe({
      next: (history) => id === this.id && this.history.set(history),
      error: () => undefined,
    });
    this.service.feedback(id).subscribe({
      next: (posts) => id === this.id && this.feedbacks.set(posts),
      error: () => undefined,
    });
    this.service.get(id).subscribe({
      next: (assignment) => {
        if (id !== this.id) return;
        this.assignment.set(assignment);
        if (this.editRequested) {
          this.editRequested = false;
          this.enableEditMode();
        }
      },
      error: () => this.notFound.set(true),
    });
    this.service.evidences(id).subscribe({
      next: (list) => {
        if (id !== this.id) return;
        this.evidences.set(
          list.map((photo) => ({
            ...photo,
            latitude: Number(photo.metadata['latitude']),
            longitude: Number(photo.metadata['longitude']),
          })),
        );
      },
      error: () => undefined,
    });
  }
}

interface Draft {
  assigneeId: string;
  title: string;
  description: string;
  priority: Assignment['priority'];
  startDate: string;
  dueDate: string;
  estimatedMinutes: number | null;
}

function describeChange({ action, metadata }: AssignmentHistory['changes'][number]) {
  switch (action) {
    case 'assignment.reassigned':
      return { iconName: 'user', title: `Reasignada de ${metadata.from} a ${metadata.to}`, badgeSeverity: 'warning' } as const;
    case 'assignment.cancelled':
      return { iconName: 'x', title: 'Asignación cancelada', description: metadata.reason, badgeSeverity: 'danger' } as const;
    case 'assignment.task_added':
      return { iconName: 'plus', title: 'Tarea agregada', description: metadata.title, badgeSeverity: 'info' } as const;
    case 'assignment.task_removed':
      return { iconName: 'trash', title: 'Tarea eliminada', description: metadata.title, badgeSeverity: 'info' } as const;
    default:
      return {
        iconName: 'pencil',
        title: 'Asignación editada',
        description: `Cambió: ${metadata.fields?.join(', ')}`,
        badgeSeverity: 'info',
      } as const;
  }
}
