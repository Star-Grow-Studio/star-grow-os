import { Injectable, effect, inject, untracked } from '@angular/core';

import { ApiService } from '@core/http/api.service';
import { ConnectionService } from '@core/offline/connection.service';
import { OfflineStore } from '@core/offline/offline-store.service';
import { Outbox } from '@core/offline/outbox.service';
import { PermissionService } from '@core/permissions/services/permission.service';

interface OfflinePack {
  readonly assignments: readonly unknown[];
  readonly quickComments: readonly string[];
  readonly details: readonly {
    readonly assignment: { readonly id: string };
    readonly evidences: readonly unknown[];
    readonly requestPhotos: readonly unknown[];
    readonly feedback: readonly unknown[];
    readonly history: unknown;
  }[];
}

/** Lo que consulta el formulario de nueva asignación. */
interface PlanningPack {
  readonly projects: unknown;
  readonly assignees: readonly unknown[];
  readonly places: readonly {
    readonly projectId: string;
    readonly location: unknown;
    readonly areas: readonly unknown[];
  }[];
}

const REFRESH_MS = 15 * 60_000;

/**
 * Deja en el dispositivo las asignaciones pendientes de quien las ejecuta, y los datos para crearlas
 * de quien asigna, aunque no los haya abierto: en campo ya no habrá red para hacerlo. Se repite al recuperar la conexión.
 */
@Injectable({ providedIn: 'root' })
export class OfflineAssignmentsService {
  private readonly api = inject(ApiService);
  private readonly store = inject(OfflineStore);
  private readonly connection = inject(ConnectionService);
  private readonly outbox = inject(Outbox);
  private readonly permissions = inject(PermissionService);

  private timer: ReturnType<typeof setTimeout> | undefined;
  private last = { owner: '', at: 0 };

  constructor() {
    effect(() => {
      const owner = this.store.owner();
      // Con cambios por enviar, lo que tiene el servidor es más viejo que lo guardado aquí.
      const ready = !this.connection.offline() && this.outbox.idle();
      const allowed = this.permissions.hasBackendPermission('assignments:read');
      clearTimeout(this.timer);
      if (owner && ready && allowed) untracked(() => this.schedule(owner));
    });
  }

  private schedule(owner: string): void {
    const elapsed = this.last.owner === owner ? Date.now() - this.last.at : REFRESH_MS;
    this.timer = setTimeout(() => this.download(owner), Math.max(0, REFRESH_MS - elapsed));
  }

  private download(owner: string): void {
    this.last = { owner, at: Date.now() };
    this.schedule(owner);
    // El navegador puede vaciar lo guardado si le falta espacio, salvo que se le pida conservarlo.
    void navigator.storage?.persist?.().catch(() => false);
    this.api.get<OfflinePack>('/assignments/offline-pack', { silentError: true }).subscribe({
      next: (pack) => void this.keep(owner, pack),
      // Sin paquete quedan las copias de lo que se vaya abriendo.
      error: () => undefined,
    });
    if (!this.permissions.hasBackendPermission('assignments:create')) return;
    this.api.get<PlanningPack>('/assignments/offline-pack/planning', { silentError: true }).subscribe({
      next: (pack) => void this.keepPlanning(owner, pack),
      error: () => undefined,
    });
  }

  private async keepPlanning(owner: string, { projects, assignees, places }: PlanningPack): Promise<void> {
    const save = (path: string, body: unknown) => this.store.save(owner, this.api.resolve(path), body);
    await save('/projects?limit=100', projects);
    await save('/assignments/assignees', assignees);
    for (const { projectId, location, areas } of places) {
      await save(`/projects/${projectId}/location`, location);
      await save(`/projects/${projectId}/areas`, areas);
    }
  }

  private async keep(owner: string, pack: OfflinePack): Promise<void> {
    const save = (path: string, body: unknown) => this.store.save(owner, this.api.resolve(`/assignments${path}`), body);
    await save('', pack.assignments);
    await save('/quick-comments', pack.quickComments);
    for (const { assignment, evidences, requestPhotos, feedback, history } of pack.details) {
      const path = `/${assignment.id}`;
      await save(path, assignment);
      await save(`${path}/evidences`, evidences);
      await save(`${path}/request-photos`, requestPhotos);
      await save(`${path}/feedback`, feedback);
      await save(`${path}/history`, history);
    }
  }
}
