import { Injectable, computed, inject, signal } from '@angular/core';
import { map, tap, type Observable } from 'rxjs';

import { DOCUMENT } from '@angular/common';

import { API_ROUTES } from '@core/http/api-routes';
import { ApiService } from '@core/http/api.service';

import type { InvitationsPage, TrackedInvitation } from '../models/invitation.model';

/** Seguimiento de las invitaciones de la empresa. */
@Injectable({ providedIn: 'root' })
export class InvitationsService {
  private readonly api = inject(ApiService);
  private readonly routes = API_ROUTES.invitations;
  private readonly document = inject(DOCUMENT);

  private readonly page = signal<InvitationsPage>({ items: [], total: 0, emailAvailable: true });
  readonly items = computed<readonly TrackedInvitation[]>(() => this.page().items);
  /** Puede superar a `items`: el servidor entrega las más recientes. */
  readonly total = computed(() => this.page().total);

  /** Sin correo, cada invitación se entrega copiando su enlace. */
  readonly emailAvailable = computed(() => this.page().emailAvailable);

  load(): Observable<InvitationsPage> {
    return this.api
      .get<InvitationsPage>(this.routes.tracking, { silentError: true })
      .pipe(tap((page) => this.page.set(page)));
  }

  /** Renueva el enlace y su vencimiento. */
  resend(id: string): Observable<{ emailSent: boolean }> {
    return this.api.post<{ emailSent: boolean }>(this.routes.resend(id), {}, { silentError: true });
  }

  /** Enlace nuevo para entregarlo a mano; el anterior deja de servir. */
  createLink(id: string): Observable<string> {
    return this.api
      .post<{ path: string }>(this.routes.link(id), {}, { silentError: true })
      .pipe(map(({ path }) => this.document.location.origin + path));
  }

  /** Tras anularla: otra invitación con los mismos grupos y proyectos. */
  inviteAgain(id: string): Observable<{ emailSent: boolean }> {
    return this.api.post<{ emailSent: boolean }>(this.routes.again(id), {}, { silentError: true });
  }

  revoke(id: string): Observable<void> {
    return this.api.delete<void>(this.routes.one(id), { silentError: true });
  }
}
