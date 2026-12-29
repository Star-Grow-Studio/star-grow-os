import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import type { Observable } from 'rxjs';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { PermissionService } from '@core/permissions/services/permission.service';
import type { AppError } from '@shared/models/app-error.model';
import { IconComponent } from '@shared/components/icon/icon.component';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import { trackChanges } from '@shared/utils/unsaved-changes';
import type { ProjectItem, ProjectTeamInvitation, SaveProjectTeamMemberDto } from '../../models/project.model';
import { ProjectWorkService } from '../../services/project-work.service';
import {
  ProjectTeamDirectoryService,
  type TeamDirectoryPerson,
} from '../../services/project-team-directory.service';
import { TEAM_AVATAR_PALETTE, extractInitials } from '../../utils/project-work.util';
import { ProjectInviteFormComponent } from '../project-invite-form/project-invite-form.component';
import { ProjectRolesPanelComponent } from '../project-roles-panel/project-roles-panel.component';
import { SheetDragDirective } from '@shared/directives/sheet-drag.directive';

interface DirectoryPerson {
  readonly id: string;
  /** Sin él, es una persona externa sin cuenta. */
  readonly userId?: string;
  readonly name: string;
  readonly initials: string;
  readonly defaultRole: string;
  readonly colorBg: string;
  readonly colorText: string;
}

interface RosterMemberItem extends DirectoryPerson {
  /** Ya estaba en el equipo. */
  readonly memberId?: string;
  readonly selected: boolean;
  readonly assignedRole: string;
  readonly taskCount: number;
}

/** Ciclo de vida del directorio real (`GET /users`). */
type DirectoryState = 'idle' | 'loading' | 'ready' | 'error';

const OWNER_ROLE = 'Responsable del proyecto';

@Component({
  selector: 'sg-project-team-drawer',
  standalone: true,
  imports: [SkeletonComponent, SheetDragDirective, CommonModule, FormsModule, IconComponent, SelectComponent, ProjectInviteFormComponent, ProjectRolesPanelComponent],
  templateUrl: './project-team-drawer.component.html',
  styleUrl: './project-team-drawer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectTeamDrawerComponent {
  private readonly directoryService = inject(ProjectTeamDirectoryService);
  private readonly work = inject(ProjectWorkService);
  protected readonly canInvite = inject(PermissionService).hasBackendPermission('users:create');

  readonly isOpen = input<boolean>(false);
  readonly project = input.required<ProjectItem>();
  /** Guardando en el servidor. */
  readonly saving = input(false);
  readonly saveError = input<string | null>(null);

  readonly closeDrawer = output<void>();
  readonly teamSaved = output<readonly SaveProjectTeamMemberDto[]>();

  /** Directorio real de la empresa (`GET /users`), sin datos fijos en el cliente. */
  protected readonly directory = signal<readonly DirectoryPerson[]>([]);
  protected readonly directoryState = signal<DirectoryState>('idle');
  /** `true` cuando el usuario ya tocó el roster: la llegada del directorio no lo pisa. */
  private rosterDirty = false;

  protected readonly searchQuery = signal('');
  protected readonly roster = signal<readonly RosterMemberItem[]>([]);
  protected readonly isInviting = signal(false);
  protected readonly inviteEmail = signal('');
  protected readonly inviteError = signal<string | null>(null);
  protected readonly inviteNotice = signal<string | null>(null);
  /** Reenviando o retirando una invitación. */
  protected readonly inviteBusy = signal(false);

  /** Muestra la administración de tipos en lugar de la lista de personas. */
  protected readonly managingRoles = signal(false);
  protected readonly roleSelectOptions = computed<readonly SelectOption[]>(() =>
    this.work.activeRoles().map(({ name }) => ({ value: name, label: name })),
  );

  private readonly changes = trackChanges(() => [
    this.roster()
      .filter((m) => m.selected)
      .map((m) => [m.id, m.assignedRole]),
    this.inviteEmail(),
  ], () => this.isOpen());

  protected readonly isManagingExisting = computed<boolean>(
    () => (this.project().team ?? []).length > 0,
  );

  protected readonly selectedCount = computed<number>(
    () => this.roster().filter((m) => m.selected).length,
  );

  protected readonly filteredRoster = computed<readonly RosterMemberItem[]>(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const list = this.roster();

    if (!query) return list;

    return list.filter(
      (person) =>
        person.name.toLowerCase().includes(query) ||
        person.assignedRole.toLowerCase().includes(query) ||
        person.defaultRole.toLowerCase().includes(query),
    );
  });

  constructor() {
    // El directorio se pide en cada apertura; si falló, el cierre deja 'idle' para reintentar.
    effect(() => {
      if (this.isOpen()) {
        if (this.directoryState() === 'idle') {
          this.loadDirectory();
          // Si falla, se puede guardar con los roles que ya tiene el equipo.
          this.work.loadRoles().subscribe({ error: () => undefined });
        }
      } else {
        if (this.directoryState() !== 'idle') this.directoryState.set('idle');
        this.managingRoles.set(false);
        this.inviteNotice.set(null);
      }
    });

    // (Re)construye el roster al abrir y cuando llega el directorio, salvo que ya se haya editado.
    effect(() => {
      if (!this.isOpen()) {
        this.rosterDirty = false;
        untracked(() => this.resetInvite());
        return;
      }
      if (this.rosterDirty) return;
      this.initializeRoster();
      this.changes.start();
    });
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.isOpen()) {
      this.onClose();
    }
  }

  protected onClose(): void {
    if (!this.saving()) this.changes.leave(() => this.closeDrawer.emit());
  }

  protected toggleMember(memberId: string): void {
    this.rosterDirty = true;
    this.roster.update((list) =>
      list.map((m) => (m.id === memberId ? { ...m, selected: !m.selected } : m)),
    );
  }

  protected updateMemberRole(memberId: string, role: string): void {
    this.rosterDirty = true;
    this.roster.update((list) =>
      list.map((m) => (m.id === memberId ? { ...m, assignedRole: role } : m)),
    );
  }

  protected getRoleOptionsFor(currentRole: string): readonly SelectOption[] {
    const options = this.roleSelectOptions();
    return !currentRole || options.some((o) => o.value === currentRole)
      ? options
      : [{ value: currentRole, label: currentRole }, ...options];
  }

  /** Quien tiene el tipo renombrado en esta lista sin guardar pasa al nombre nuevo. */
  protected onRoleRenamed({ from, to }: { readonly from: string; readonly to: string }): void {
    this.roster.update((list) => list.map((m) => (m.assignedRole === from ? { ...m, assignedRole: to } : m)));
  }

  protected toggleInvite(): void {
    const opening = !this.isInviting();
    this.resetInvite();
    this.inviteNotice.set(null);
    this.isInviting.set(opening);
  }

  protected onInviteSent(notice: string): void {
    this.resetInvite();
    this.inviteNotice.set(notice);
  }

  protected resendInvite({ id, email }: ProjectTeamInvitation): void {
    this.runInvite(this.work.resendInvitation(this.project().id, id), (sent) =>
      this.inviteNotice.set(sent ? `Invitación reenviada a ${email}.` : `No se pudo enviar el correo a ${email}.`),
    );
  }

  protected removeInvite({ id, email }: ProjectTeamInvitation): void {
    this.runInvite(this.work.removeInvitation(this.project().id, id), () =>
      this.inviteNotice.set(`${email} ya no entrará a este proyecto.`),
    );
  }

  private runInvite<T>(request: Observable<T>, done: (result: T) => void): void {
    if (this.inviteBusy()) return;
    this.inviteBusy.set(true);
    this.inviteError.set(null);
    this.inviteNotice.set(null);
    request.subscribe({
      next: (result) => {
        this.inviteBusy.set(false);
        done(result);
      },
      error: (error: AppError) => {
        this.inviteBusy.set(false);
        this.inviteError.set(error.userMessage || 'No se pudo completar. Inténtalo de nuevo.');
      },
    });
  }

  protected clearSearch(): void {
    this.searchQuery.set('');
  }

  /** Vuelve a intentar cargar el directorio tras un fallo. */
  protected retryDirectory(): void {
    this.directoryState.set('idle');
  }

  protected onSave(): void {
    if (this.saving()) return;
    // Un correo escrito y sin enviar se perdería al guardar.
    if (this.inviteEmail().trim()) {
      return this.inviteError.set('Envía la invitación o cancélala antes de guardar el equipo.');
    }
    // Quien abre el drawer lo cierra cuando el servidor confirma; si falla, no se pierde nada.
    this.teamSaved.emit(
      this.roster()
        .filter((m) => m.selected)
        .map((m) => ({ id: m.memberId, userId: m.userId, name: m.name, role: m.assignedRole })),
    );
  }

  protected isProjectOwner(name: string): boolean {
    const owner = this.project().owner?.trim().toLowerCase();
    return Boolean(owner && name.trim().toLowerCase() === owner);
  }

  private initializeRoster(): void {
    const p = this.project();
    const existingTeam = p.team ?? [];
    // Una cuenta se reconoce por su id; una persona externa, por su nombre.
    const seenUsers = new Set<string>();
    const seenNames = new Set<string>();
    const items: RosterMemberItem[] = [];

    // 1. Incluir miembros ya asignados primero
    for (const member of existingTeam) {
      if (member.userId) seenUsers.add(member.userId);
      else seenNames.add(member.name.toLowerCase());
      items.push({
        id: member.id,
        memberId: member.id,
        userId: member.userId,
        name: member.name,
        initials: member.initials,
        defaultRole: member.role,
        assignedRole: member.role,
        colorBg: member.colorBg || '#e7f5ff',
        colorText: member.colorText || '#0d99ff',
        selected: true,
        taskCount: member.taskCount,
      });
    }

    // 2. Resto del directorio de colaboradores
    for (const person of this.directory()) {
      if (seenUsers.has(person.id) || seenNames.has(person.name.toLowerCase())) continue;

      const isOwner = this.isProjectOwner(person.name);
      items.push({
        ...person,
        selected: existingTeam.length === 0 && isOwner,
        assignedRole: this.work.defaultRole(isOwner ? OWNER_ROLE : undefined),
        taskCount: 0,
      });
    }

    this.roster.set(items);
    this.searchQuery.set('');
    this.rosterDirty = false;
  }

  /** Pide el directorio real; el aviso lo da el propio estado del drawer. */
  private loadDirectory(): void {
    this.directoryState.set('loading');
    this.directoryService.list().subscribe({
      next: (people) => {
        this.directory.set(people.map((person, index) => this.toDirectoryPerson(person, index)));
        this.directoryState.set('ready');
      },
      error: () => this.directoryState.set('error'),
    });
  }

  private toDirectoryPerson(person: TeamDirectoryPerson, index: number): DirectoryPerson {
    const palette = TEAM_AVATAR_PALETTE[index % TEAM_AVATAR_PALETTE.length];
    return {
      id: person.id,
      userId: person.id,
      name: person.name,
      initials: extractInitials(person.name),
      defaultRole: person.role,
      colorBg: palette.bg,
      colorText: palette.text,
    };
  }

  private resetInvite(): void {
    this.isInviting.set(false);
    this.inviteEmail.set('');
    this.inviteError.set(null);
  }
}
