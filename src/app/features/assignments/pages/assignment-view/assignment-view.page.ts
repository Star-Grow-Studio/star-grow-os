import { currentPosition, type DevicePosition } from '@shared/utils/position.util';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';
import { DateFormatService } from '@core/preferences/date-format.service';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable, catchError, distinctUntilChanged, filter, forkJoin, lastValueFrom, map, of, switchMap, tap } from 'rxjs';

import { SessionService } from '@core/auth/services/session.service';
import { Outbox, type OutboxItem } from '@core/offline/outbox.service';
import { NotificationService } from '@core/notifications/services/notification.service';
import { PermissionService } from '@core/permissions/services/permission.service';
import { DropdownComponent, DropdownTriggerDirective } from '@shared/components/dropdown/dropdown.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import type { IconName } from '@shared/components/icon/icon-registry';

import { FieldCameraComponent } from '../../components/field-camera/field-camera.component';
import { CancelModalComponent } from '../../components/cancel-modal/cancel-modal.component';
import { CompleteModalComponent } from '../../components/complete-modal/complete-modal.component';
import { NonComplianceModalComponent } from '../../components/non-compliance-modal/non-compliance-modal.component';
import { ReopenModalComponent } from '../../components/reopen-modal/reopen-modal.component';
import {
  AssignmentEditDrawerComponent,
  type AssignmentEditPayload,
} from '../../components/assignment-edit-drawer/assignment-edit-drawer.component';
import {
  MAX_EVIDENCES_PER_ASSIGNMENT,
  MIN_EVIDENCES_PER_ASSIGNMENT,
  type CreateNonComplianceDto,
  type ReopenAssignmentDto,
} from '../../models/assignment.model';
import {
  AssignmentsApiService,
  type Assignment,
  type AssignmentHistory,
  type Evidence,
  type FeedbackCategory,
  type FeedbackPost,
  type PhotoCapture,
} from '../../services/assignments-api.service';
import { deadlineNote } from '../../utils/deadline.util';
import { withPendingEvidences, withPendingFeedback, withPendingWork } from '../../utils/pending-work.util';
import { ButtonComponent } from '@shared/components/button/button.component';
import { ConfirmDialogComponent } from '@shared/components/confirm-dialog/confirm-dialog.component';
import { PhotoStripComponent, type StripPhoto } from '@shared/components/photo-strip/photo-strip.component';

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

const QUEUED = 'Guardado en este dispositivo. Se enviará al volver la señal.';

/** Detalle en vivo. Las acciones de ejecución solo las tiene el colaborador asignado. */
@Component({
  selector: 'sg-assignment-view',
  standalone: true,
  imports: [SkeletonComponent, PhotoStripComponent, ButtonComponent, ConfirmDialogComponent,
    CommonModule,
    RouterLink,
    IconComponent,
    FieldCameraComponent,
    NonComplianceModalComponent,
    ReopenModalComponent,
    CancelModalComponent,
    CompleteModalComponent,
    AssignmentEditDrawerComponent,
    DropdownComponent,
    DropdownTriggerDirective,
  ],
  templateUrl: './assignment-view.page.html',
  styleUrl: './assignment-view.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AssignmentViewPage {
  private readonly dates = inject(DateFormatService);
  private readonly service = inject(AssignmentsApiService);
  private readonly session = inject(SessionService);
  private readonly toast = inject(NotificationService);
  private readonly permissions = inject(PermissionService);
  private readonly outbox = inject(Outbox);

  protected readonly categories: readonly FeedbackCategory[] = ['novedad', 'acceso', 'comentario'];
  protected readonly categoryShort: Readonly<Record<FeedbackCategory, string>> = {
    novedad: 'Novedad',
    acceso: 'Acceso',
    comentario: 'Comentario',
    finalizacion: 'Cierre',
    cliente: 'Cliente',
  };
  protected readonly steps = computed(() => {
    const item = this.assignment();
    if (!item) return [];
    if (item.status === 'cancelled') {
      return [
        { label: 'Pendiente', state: 'done' },
        { label: 'Cancelada', state: 'rejected' },
      ];
    }
    if (item.status === 'stand_by') {
      // Detenida por un incumplimiento: el ciclo se congela donde estaba.
      return [
        { label: item.startedAt ? 'En curso' : 'Pendiente', state: 'done' },
        { label: 'En espera', state: 'rejected' },
      ];
    }
    const flow = ['pending', 'in_progress', 'completed'];
    const current = item.status === 'completed' ? flow.length : flow.indexOf(item.status);
    return ['Pendiente', 'En curso', 'Completada'].map((label, index) => ({
      label: item.overdue && index === current ? `${label} · vencida` : label,
      state: index < current ? 'done' : index > current ? 'pending' : item.overdue ? 'late' : 'current',
    }));
  });
  protected readonly maxEvidences = computed(
    () => this.assignment()?.rules?.maxEvidences ?? MAX_EVIDENCES_PER_ASSIGNMENT,
  );
  protected readonly minEvidences = computed(
    () => this.assignment()?.rules?.minEvidences ?? MIN_EVIDENCES_PER_ASSIGNMENT,
  );
  protected readonly evidenceSlots = computed(() => Array.from({ length: this.maxEvidences() }, (_, i) => i + 1));
  // Lo último consultado; encima va lo que se hizo aquí y aún no se ha enviado.
  private readonly loaded = signal<Assignment | null>(null);
  private readonly loadedEvidences = signal<readonly EvidencePhoto[]>([]);
  private readonly loadedFeedbacks = signal<readonly FeedbackPost[]>([]);
  protected readonly assignment = computed(() => {
    const loaded = this.loaded();
    return loaded && withPendingWork(loaded, this.outbox.items());
  });
  protected readonly evidences = computed<readonly EvidencePhoto[]>(() =>
    withPendingEvidences(this.loadedEvidences(), this.loaded(), this.outbox.items(), (item) =>
      this.outbox.photoUrl(item),
    ),
  );
  /** Lo que el servidor rechazó: detiene lo que se hizo después, hasta que se decida. */
  protected readonly rejected = computed(() =>
    this.outbox.failed().find((item) => item.scope === this.loaded()?.id),
  );
  protected readonly heldBack = computed(
    () => this.outbox.waiting().filter((item) => item.scope === this.rejected()?.scope).length,
  );
  protected readonly discarding = signal<OutboxItem | null>(null);
  protected readonly requestPhotos = signal<readonly StripPhoto[]>([]);
  protected readonly notFound = signal(false);
  /** No se pudo consultar y tampoco está en este dispositivo. */
  protected readonly unreachable = signal(false);
  protected readonly busy = signal(false);
  protected readonly cameraOpen = signal(false);
  protected readonly cameraUploadError = signal<string | null>(null);
  protected readonly previewEvidence = signal<EvidencePhoto | null>(null);
  protected readonly isTimelineExpanded = signal(false);

  protected readonly feedbacks = computed(() =>
    withPendingFeedback(this.loadedFeedbacks(), this.loaded()?.id ?? '', this.outbox.items(), this.userName()),
  );
  protected readonly publishing = signal(false);
  protected readonly newCommentText = signal('');
  protected readonly newCommentCategory = signal<FeedbackCategory>('novedad');
  protected readonly activeReplyPostId = signal<string | null>(null);
  protected readonly replyDraftText = signal('');

  protected readonly history = signal<AssignmentHistory>({ nonCompliances: [], reopenings: [], changes: [] });
  /** Causa del último guardado fallido en el cajón de edición. */
  protected readonly editError = signal<string | null>(null);
  protected readonly editDrawerOpen = signal(false);
  protected readonly newTaskTitle = signal('');
  protected readonly cancelModalOpen = signal(false);
  protected readonly completeModalOpen = signal(false);
  protected readonly quickComments = signal<readonly string[]>([]);
  private quickCommentsLoaded = false;
  /** Sin terminar ni cancelar. En espera sigue abierta: se edita y reasigna sin salir de la pausa. */
  private readonly open = computed(() => {
    const status = this.assignment()?.status;
    return status === 'pending' || status === 'in_progress' || status === 'stand_by';
  });
  protected readonly canEdit = computed(() => this.open() && this.allows('assignments:edit'));
  protected readonly canCancel = computed(() => this.open() && this.allows('assignments:cancel'));
  protected readonly canReportFailure = computed(() => {
    const status = this.assignment()?.status;
    return status !== 'cancelled' && status !== 'stand_by' && this.allows('assignments:reopen');
  });
  protected readonly canResume = computed(
    () => this.assignment()?.status === 'stand_by' && this.allows('assignments:reopen'),
  );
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
  /** Cómo va el plazo, en palabras. Cancelada ya no tiene. */
  protected readonly deadline = computed(() => {
    const item = this.assignment();
    return item ? deadlineNote(item) : null;
  });
  protected readonly activeReopening = computed(() => {
    const item = this.assignment();
    if (!item || item.status === 'completed' || item.status === 'cancelled' || item.hasNonCompliance || item.overdue) {
      return null;
    }
    return this.history().reopenings[0] ?? null;
  });
  /**
   * Estado excepcional de la asignación en un solo panel: en espera,
   * incumplimiento o fuera de plazo, reabierta o cancelada. `null` si sigue su
   * ciclo normal.
   */
  protected readonly statusPanel = computed<StatusPanel | null>(() => {
    const item = this.assignment();
    if (!item) return null;

    const nonCompliance = this.openNonCompliance();
    const fix = this.correction();
    const deadline: StatusChip[] = fix
      ? [
          fix.overdue
            ? { icon: 'alert-circle', label: `Subsanación vencida el ${this.formatDay(fix.date)}`, danger: true }
            : { icon: 'calendar', label: `Subsanar antes del ${this.formatDay(fix.date)}` },
        ]
      : [];

    if (item.status === 'stand_by') {
      return {
        tone: 'warning',
        icon: 'player-pause',
        eyebrow: 'En espera',
        title: nonCompliance?.title ?? 'Pausada por un incumplimiento',
        detail: this.canResume()
          ? 'El ciclo está detenido. Reanúdala cuando el incumplimiento esté corregido.'
          : 'El ciclo está detenido hasta que un supervisor la reanude.',
        chips: deadline,
        resume: this.canResume(),
      };
    }
    if (item.hasNonCompliance || item.overdue) {
      return {
        tone: 'danger',
        icon: 'alert-circle',
        eyebrow: nonCompliance ? 'Incumplimiento' : 'Fuera de plazo',
        title: nonCompliance?.title ?? 'La fecha límite ya pasó',
        detail: nonCompliance ? undefined : `Vencía el ${this.formatDay(item.dueDate)}.`,
        chips: deadline,
        resume: false,
      };
    }
    const reopening = this.activeReopening();
    if (reopening) {
      return {
        tone: 'info',
        icon: 'refresh',
        eyebrow: 'Reabierta',
        title: reopening.reason,
        detail: `Por ${reopening.reopenedByName}`,
        chips: [{ icon: 'calendar', label: `Nueva fecha límite ${this.formatDay(reopening.newDueDate)}` }],
        resume: false,
      };
    }
    const cancelled = this.cancellation();
    if (cancelled) {
      return {
        tone: 'muted',
        icon: 'x',
        eyebrow: 'Cancelada',
        title: String(cancelled.metadata.reason ?? 'Sin motivo registrado'),
        detail: `Por ${cancelled.actorName}`,
        chips: [],
        resume: false,
      };
    }
    return null;
  });

  protected readonly canReopen = computed(() => {
    const item = this.assignment();
    return (
      !!item &&
      this.allows('assignments:reopen') &&
      (item.status === 'completed' || item.status === 'cancelled' || item.overdue || item.hasNonCompliance)
    );
  });
  protected readonly hasMenu = computed(
    () => this.canReportFailure() || this.canCancel() || (this.canEdit() && this.canReopen()),
  );
  protected readonly userName = computed(() => {
    const user = this.session.user();
    return user ? `${user.firstName} ${user.lastName}` : '';
  });
  protected readonly canPost = computed(
    () =>
      this.isMine() ||
      ['create', 'edit', 'reopen', 'cancel'].some((action) => this.allows(`assignments:${action}`)),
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
          timestamp: takenAt(photo),
          badgeSeverity: 'info',
        }),
      ),
      ...this.feedbacks().map(
        (post): TimelineEvent => ({
          id: post.id,
          iconName: 'message',
          title:
            post.category === 'cliente'
              ? 'Observación del cliente'
              : `Novedad reportada: ${this.getCategoryLabel(post.category)}`,
          description: post.comment || `Adjuntó ${post.photos?.length ?? 0} foto(s)`,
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
          this.loaded.set(null);
          this.loadedEvidences.set([]);
          this.loadedFeedbacks.set([]);
          this.history.set({ nonCompliances: [], reopenings: [], changes: [] });
          this.newTaskTitle.set('');
          this.newCommentText.set('');
          this.activeReplyPostId.set(null);
          this.notFound.set(false);
          void this.load();
        }),
        switchMap((id) =>
          this.service.changes().pipe(filter((c) => c.type === 'connected' || c.assignmentId === id)),
        ),
        takeUntilDestroyed(),
      )
      // Mientras se envía la cola cada cambio avisaría por separado: se consulta una vez, al terminar.
      .subscribe(() => !this.outbox.sending() && void this.load());
    this.outbox.whenDelivered(async (scopes) => scopes.has(this.id) && this.load());
  }

  protected onRetry(item: OutboxItem): void {
    void this.outbox.retry(item);
  }

  protected onDiscard(item: OutboxItem): void {
    this.discarding.set(null);
    void this.outbox.discard(item);
  }

  protected onStartExecution(): void {
    const id = this.id;
    this.run(
      this.located(this.assignment()?.rules?.requireLocationToStart, (at) => this.service.start(id, at)),
      '¡Asignación iniciada!',
    );
  }

  protected onCompleteAssignment(): void {
    this.completeModalOpen.set(true);
    // Los comentarios rápidos se piden una sola vez, al primer cierre.
    if (!this.quickCommentsLoaded) {
      this.quickCommentsLoaded = true;
      this.service.quickComments().subscribe({
        next: (comments) => this.quickComments.set(comments),
        error: () => this.quickComments.set([]),
      });
    }
  }

  protected onConfirmComplete(comment: string): void {
    const id = this.id;
    this.run(
      this.located(this.assignment()?.rules?.requireLocationToComplete, (at) =>
        this.service.complete(id, comment, at),
      ),
      '¡Asignación completada con éxito!',
      () => {
        this.completeModalOpen.set(false);
        void this.load();
      },
    );
  }

  /** Pide el GPS antes de la acción solo si la empresa lo exige. */
  private located(
    required: boolean | undefined,
    action: (position?: DevicePosition) => Observable<Assignment | null>,
  ): Observable<Assignment | null> {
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
      next: (saved) => {
        this.busy.set(false);
        this.cameraOpen.set(false);
        if (saved === null) return void this.toast.info(QUEUED);
        this.toast.success('Fotografía guardada.');
        void this.load();
      },
      error: (error: { userMessage?: string }) => {
        this.busy.set(false);
        this.cameraUploadError.set(error.userMessage ?? 'No se pudo subir la foto.');
      },
    });
  }

  protected onRegisterNonCompliance({ assignmentId: _, ...body }: CreateNonComplianceDto): void {
    this.service.registerNonCompliance(this.id, body).subscribe({
      next: (history) => {
        this.history.set(history);
        this.toast.success('Incumplimiento registrado y notificado.');
        void this.load();
      },
      error: (error: { userMessage?: string }) =>
        this.toast.error(error.userMessage ?? 'No se pudo registrar.'),
    });
  }

  protected onConfirmReopen(dto: ReopenAssignmentDto): void {
    this.run(
      this.service.reopen(this.id, {
        reason: dto.reason,
        dueDate: dto.newDueDateIso,
        estimatedMinutes: dto.newEstimatedMinutes,
      }),
      'Asignación reabierta. Se notificó al usuario.',
      () => void this.load(),
    );
  }

  /** Sale de la espera: vuelve al ciclo y cierra los incumplimientos abiertos. */
  protected onResume(): void {
    this.run(this.service.resume(this.id), 'Asignación reanudada.', () => void this.load());
  }

  private allows(permission: string): boolean {
    return this.permissions.allows(this.assignment(), permission);
  }

  protected openEditDrawer(): void {
    const item = this.assignment();
    if (!item || !this.canEdit()) return;
    this.editError.set(null);
    this.editDrawerOpen.set(true);
  }

  protected onSaveEdit(payload: AssignmentEditPayload): void {
    this.busy.set(true);
    this.editError.set(null);
    this.service
      .update(this.id, {
        ...payload,
        startDate: payload.startDate || undefined,
        estimatedMinutes: payload.estimatedMinutes ?? undefined,
      })
      .subscribe({
        next: (assignment) => {
          this.busy.set(false);
          this.editDrawerOpen.set(false);
          this.loaded.set(assignment);
          this.toast.success('Asignación actualizada correctamente.');
          void this.load();
        },
        // Se conserva el cajón abierto para corregir el dato.
        error: (error: { userMessage?: string }) => {
          this.busy.set(false);
          this.editError.set(error.userMessage ?? 'No se pudo guardar el cambio.');
        },
      });
  }

  protected onCancelAssignment(reason: string): void {
    this.run(this.service.cancel(this.id, reason), 'Asignación cancelada.', () => void this.load());
  }

  protected onAddTask(): void {
    const title = this.newTaskTitle().trim();
    if (!title || this.busy()) return;
    this.run(this.service.addTask(this.id, title), undefined, () => {
      this.newTaskTitle.set('');
      void this.load();
    });
  }

  protected onRemoveTask(taskId: string): void {
    this.run(this.service.removeTask(this.id, taskId), undefined, () => void this.load());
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

  protected getUserInitials(name: string): string {
    const [first = '', second] = name.trim().split(/\s+/);
    return (second ? first.charAt(0) + second.charAt(0) : first.slice(0, 2)).toUpperCase() || 'CO';
  }

  protected getCategoryLabel(category: FeedbackCategory): string {
    return {
      novedad: 'Novedad en sitio',
      acceso: 'Área bloqueada / Acceso',
      comentario: 'Observación',
      finalizacion: 'Observación de cierre',
      cliente: 'Cliente',
    }[category];
  }

  protected getCategoryIcon(category: FeedbackCategory): IconName {
    return (
      {
        novedad: 'info-circle',
        acceso: 'lock',
        comentario: 'message-circle',
        finalizacion: 'check',
        cliente: 'user',
      } as const
    )[category];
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

  protected readonly takenAt = takenAt;

  protected formatDay(day: string): string {
    return this.dates.date(day);
  }

  protected toIso(at: number): string {
    return new Date(at).toISOString();
  }

  protected formatTimestamp(iso: string): string {
    try {
      const date = new Date(iso);
      return this.dates.dateTime(date);
    } catch {
      return iso;
    }
  }

  private run(action: Observable<Assignment | null>, success?: string, done?: () => void): void {
    this.busy.set(true);
    action.subscribe({
      next: (assignment) => {
        this.busy.set(false);
        if (assignment) this.loaded.set(assignment);
        if (success) assignment ? this.toast.success(success) : this.toast.info(QUEUED);
        done?.();
      },
      error: (error: { userMessage?: string }) => {
        this.busy.set(false);
        this.toast.error(error.userMessage ?? 'No se pudo guardar el cambio.');
        void this.load();
      },
    });
  }

  private send(action: Observable<FeedbackPost[] | null>, done: () => void): void {
    if (this.publishing()) return;
    this.publishing.set(true);
    action.subscribe({
      next: (posts) => {
        this.publishing.set(false);
        if (posts) this.loadedFeedbacks.set(posts);
        done();
      },
      error: (error: { userMessage?: string }) => {
        this.publishing.set(false);
        this.toast.error(error.userMessage ?? 'No se pudo publicar.');
      },
    });
  }

  /** Termina cuando todo respondió; lo que falle conserva lo que ya se veía. */
  private load(): Promise<unknown> {
    const id = this.id;
    const read = <T>(source: Observable<T>, show: (value: T) => void, fail?: (error: { kind?: string }) => void) =>
      source.pipe(
        tap((value) => id === this.id && show(value)),
        catchError((error: { kind?: string }) => {
          if (id === this.id) fail?.(error);
          return of(null);
        }),
      );
    return lastValueFrom(
      forkJoin([
        read(this.service.requestPhotos(id), (photos) => this.requestPhotos.set(photos)),
        read(this.service.history(id), (history) => this.history.set(history)),
        read(this.service.feedback(id), (posts) => this.loadedFeedbacks.set(posts)),
        read(
          this.service.get(id),
          (assignment) => {
            this.loaded.set(assignment);
            if (this.editRequested) {
              this.editRequested = false;
              this.openEditDrawer();
            }
          },
          (error) => {
            this.unreachable.set(error.kind === 'network');
            this.notFound.set(true);
          },
        ),
        read(this.service.evidences(id), (list) =>
          this.loadedEvidences.set(
            list.map((photo) => ({
              ...photo,
              latitude: Number(photo.metadata['latitude']),
              longitude: Number(photo.metadata['longitude']),
            })),
          ),
        ),
      ]),
      { defaultValue: null },
    );
  }
}

/** Cuándo se tomó: sin red, la foto llega al servidor mucho después. */
const takenAt = (photo: Evidence): string => photo.metadata['capturedAt'] ?? photo.createdAt;

interface StatusChip {
  readonly icon: IconName;
  readonly label: string;
  readonly danger?: boolean;
}

interface StatusPanel {
  readonly tone: 'danger' | 'warning' | 'info' | 'muted';
  readonly icon: IconName;
  readonly eyebrow: string;
  readonly title: string;
  readonly detail?: string;
  readonly chips: readonly StatusChip[];
  readonly resume: boolean;
}

function describeChange({ action, metadata }: AssignmentHistory['changes'][number]) {
  switch (action) {
    case 'assignment.reassigned':
      return { iconName: 'user', title: `Reasignada de ${metadata.from} a ${metadata.to}`, badgeSeverity: 'warning' } as const;
    case 'assignment.cancelled':
      return { iconName: 'x', title: 'Asignación cancelada', description: metadata.reason, badgeSeverity: 'danger' } as const;
    case 'assignment.stand_by':
      return { iconName: 'player-pause', title: 'Asignación en espera', description: 'Marcada como no cumplida', badgeSeverity: 'warning' } as const;
    case 'assignment.resumed':
      return { iconName: 'player-play', title: 'Asignación reanudada', badgeSeverity: 'info' } as const;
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
