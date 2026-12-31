import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import type { Observable } from 'rxjs';

import { NotificationService } from '@core/notifications/services/notification.service';
import { PermissionService } from '@core/permissions/services/permission.service';
import { BadgeComponent } from '@shared/components/badge/badge.component';
import { ButtonComponent } from '@shared/components/button/button.component';
import { ConfirmDialogComponent } from '@shared/components/confirm-dialog/confirm-dialog.component';
import { EmptyStateComponent } from '@shared/components/empty-state/empty-state.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';
import type { AppError } from '@shared/models/app-error.model';
import { SgDatePipe } from '@shared/pipes/sg-date.pipe';

import {
  INVITATION_STATUS,
  invitationFunnel,
  invitationSteps,
  type InvitationStatus,
  type TrackedInvitation,
} from '../../models/invitation.model';
import { InvitationsService } from '../../services/invitations.service';

type StatusFilter = 'all' | InvitationStatus;

/** Trazabilidad de las invitaciones: si salieron, se abrieron y se aceptaron. */
@Component({
  selector: 'sg-invitations-page',
  imports: [
    BadgeComponent,
    ButtonComponent,
    ConfirmDialogComponent,
    EmptyStateComponent,
    IconComponent,
    SelectComponent,
    SkeletonComponent,
    SgDatePipe,
  ],
  templateUrl: './invitations.page.html',
  styleUrl: './invitations.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvitationsPage {
  private readonly service = inject(InvitationsService);
  private readonly notifications = inject(NotificationService);
  protected readonly canManage = inject(PermissionService).hasBackendPermission('users:create');

  protected readonly statusInfo = INVITATION_STATUS;
  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly search = signal('');
  protected readonly status = signal<StatusFilter>('all');
  /** Invitación que se está reenviando o anulando. */
  protected readonly busyId = signal<string | null>(null);
  protected readonly revoking = signal<TrackedInvitation | null>(null);
  /** Ya entró al enlace: reenviar se lo cambia, así que se confirma antes. */
  protected readonly resending = signal<TrackedInvitation | null>(null);

  /** Enlaces generados en esta visita. No se pueden recuperar después: pedir otro invalida el anterior. */
  protected readonly links = signal<Readonly<Record<string, string>>>({});
  /** Ya tenía un enlace en uso: se confirma antes de cambiárselo. */
  protected readonly relinking = signal<TrackedInvitation | null>(null);
  protected readonly emailAvailable = this.service.emailAvailable;

  protected readonly items = this.service.items;
  protected readonly total = this.service.total;
  protected readonly funnel = computed(() => invitationFunnel(this.items()));

  protected readonly statusOptions = computed<readonly SelectOption[]>(() => [
    { value: 'all', label: `Todos los estados (${this.items().length})` },
    ...(Object.keys(INVITATION_STATUS) as InvitationStatus[]).map((status) => ({
      value: status,
      label: `${INVITATION_STATUS[status].label} (${this.items().filter((i) => i.status === status).length})`,
    })),
  ]);

  protected readonly visible = computed(() => {
    const query = this.search().trim().toLowerCase();
    const status = this.status();
    return this.items()
      .filter((i) => status === 'all' || i.status === status)
      .filter(
        (i) =>
          !query ||
          [i.email, i.invitedBy, i.acceptedBy, ...i.projects.flatMap((p) => [p.name, p.position])].some((text) =>
            text?.toLowerCase().includes(query),
          ),
      )
      .map((invitation) => ({
        ...invitation,
        steps: invitationSteps(invitation),
        pending: !invitation.acceptedAt && !invitation.revokedAt,
        // Llegan de la más reciente a la más antigua: si hay otra posterior, se actúa sobre esa.
        canInviteAgain:
          !!invitation.revokedAt && this.items().find((i) => i.email === invitation.email)?.id === invitation.id,
      }));
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    if (!this.items().length) this.state.set('loading');
    this.service.load().subscribe({
      next: () => this.state.set('ready'),
      error: () => this.state.set('error'),
    });
  }

  protected setStatus(value: string): void {
    this.status.set(value as StatusFilter);
  }

  protected askResend(invitation: TrackedInvitation): void {
    if (this.busyId()) return;
    if (invitation.status === 'visited') this.resending.set(invitation);
    else this.resend(invitation);
  }

  protected askLink(invitation: TrackedInvitation): void {
    if (this.busyId()) return;
    const known = this.links()[invitation.id];
    if (known) void this.copy(known);
    else if (invitation.linkAt || invitation.visitedAt) this.relinking.set(invitation);
    else this.createLink(invitation);
  }

  protected createLink({ id }: TrackedInvitation): void {
    this.run(id, this.service.createLink(id), (link) => {
      this.links.update((links) => ({ ...links, [id]: link }));
      void this.copy(link);
    });
  }

  /** Si el navegador no deja copiar, el enlace queda a la vista para hacerlo a mano. */
  private async copy(link: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(link);
      this.notifications.success('Enlace copiado. Envíaselo solo a esa persona: quien lo tenga puede crear la cuenta.');
    } catch {
      this.notifications.info('El enlace está listo. Selecciónalo y cópialo.');
    }
  }

  protected resend({ id, email }: TrackedInvitation): void {
    this.run(id, this.service.resend(id), ({ emailSent }) =>
      emailSent
        ? this.notifications.success(`Invitación reenviada a ${email}. El enlace anterior ya no sirve.`)
        : this.notifications.error(`No se pudo enviar el correo a ${email}. Inténtalo de nuevo en un momento.`),
    );
  }

  protected inviteAgain({ id, email }: TrackedInvitation): void {
    this.run(id, this.service.inviteAgain(id), ({ emailSent }) =>
      emailSent
        ? this.notifications.success(`Nueva invitación enviada a ${email}.`)
        : this.notifications.info(`La invitación de ${email} quedó creada, pero sin correo. Copia su enlace y envíaselo.`),
    );
  }

  protected confirmRevoke(): void {
    const invitation = this.revoking();
    if (!invitation) return;
    this.run(invitation.id, this.service.revoke(invitation.id), () => {
      this.revoking.set(null);
      this.notifications.success(`La invitación de ${invitation.email} quedó anulada.`);
    });
  }

  private run<T>(id: string, request: Observable<T>, done: (result: T) => void): void {
    if (this.busyId()) return;
    this.busyId.set(id);
    request.subscribe({
      next: (result) => {
        this.busyId.set(null);
        this.resending.set(null);
        this.relinking.set(null);
        done(result);
        this.load();
      },
      error: (error: AppError) => {
        this.busyId.set(null);
        this.revoking.set(null);
        this.relinking.set(null);
        this.resending.set(null);
        this.notifications.error(error.userMessage || 'No se pudo completar. Inténtalo de nuevo.');
      },
    });
  }
}
