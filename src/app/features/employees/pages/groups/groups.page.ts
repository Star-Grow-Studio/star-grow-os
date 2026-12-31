import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { NotificationService } from '@core/notifications/services/notification.service';
import { PermissionService } from '@core/permissions/services/permission.service';
import { Permission } from '@core/permissions/models/permission.model';
import { AvatarComponent } from '@shared/components/avatar/avatar.component';
import { BadgeComponent } from '@shared/components/badge/badge.component';
import { ButtonComponent } from '@shared/components/button/button.component';
import { ConfirmDialogComponent } from '@shared/components/confirm-dialog/confirm-dialog.component';
import { EmptyStateComponent } from '@shared/components/empty-state/empty-state.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';
import type { AppError } from '@shared/models/app-error.model';

import { GroupDrawerComponent } from '../../components/group-drawer/group-drawer.component';
import type { GroupPerson, PermissionGroup } from '../../models/group.model';
import { GroupsService } from '../../services/groups.service';

const VISIBLE_AVATARS = 5;

/** Grupos de permisos: qué puede hacer cada uno y quién está en él. */
@Component({
  selector: 'sg-groups-page',
  imports: [
    AvatarComponent,
    BadgeComponent,
    ButtonComponent,
    ConfirmDialogComponent,
    EmptyStateComponent,
    GroupDrawerComponent,
    IconComponent,
    SkeletonComponent,
  ],
  templateUrl: './groups.page.html',
  styleUrl: './groups.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GroupsPage {
  private readonly service = inject(GroupsService);
  private readonly notifications = inject(NotificationService);
  /** Sin permiso para ver a las personas se configuran los grupos sin su lista. */
  private readonly canSeePeople = inject(PermissionService).hasAnyPermission([
    Permission.USER_VIEW,
    Permission.EMPLOYEE_VIEW,
  ]);

  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly people = signal<readonly GroupPerson[] | null>(null);
  /** Grupo abierto en el panel; `'new'` para uno nuevo. */
  protected readonly opened = signal<PermissionGroup | 'new' | null>(null);
  protected readonly deleting = signal<PermissionGroup | null>(null);
  protected readonly busy = signal(false);
  protected readonly canCreate = this.service.canCreate;

  protected readonly cards = computed(() => {
    const byId = new Map((this.people() ?? []).map((person) => [person.id, person]));
    return this.service.groups().map((group) => {
      const members = group.memberIds.flatMap((id) => byId.get(id) ?? []);
      return {
        group,
        shown: members.slice(0, VISIBLE_AVATARS),
        extra: Math.max(0, members.length - VISIBLE_AVATARS),
        // Pantallas en las que puede hacer algo.
        screens: this.service
          .modules()
          .filter((module) => module.permissions.some((p) => group.permissions.includes(p.code)))
          .map((module) => module.name),
        projects: this.projectsOf(group),
        canDelete: group.editable && !group.isDefault && !group.memberIds.length && !group.pendingInvitations,
      };
    });
  });

  protected readonly withoutGroup = computed(() => {
    const grouped = new Set(this.service.groups().flatMap((group) => group.memberIds));
    return (this.people() ?? []).filter((person) => person.status === 'active' && !grouped.has(person.id));
  });

  private projectsOf(group: PermissionGroup): string {
    if (group.allProjects) return 'Todos los proyectos';
    const [first] = this.service.projects().filter((project) => group.projectIds.includes(project.id));
    if (!first) return group.projectIds.length ? `${group.projectIds.length} proyectos` : 'Los que tenga asignados cada persona';
    const rest = group.projectIds.length - 1;
    return rest ? `${first.name} y ${rest} más` : first.name;
  }

  constructor() {
    this.load();
  }

  protected load(): void {
    if (!this.service.groups().length) this.state.set('loading');
    this.service.load().subscribe({
      next: () => this.state.set('ready'),
      error: () => this.state.set('error'),
    });
    if (this.canSeePeople) {
      this.service.people().subscribe({ next: (list) => this.people.set(list), error: () => undefined });
    }
  }

  protected closeDrawer(savedName: string | null): void {
    this.opened.set(null);
    if (savedName) {
      this.notifications.success(`«${savedName}» quedó guardado. Los cambios aplican de inmediato.`);
    }
  }

  protected confirmDelete(): void {
    const group = this.deleting();
    if (!group || this.busy()) return;
    this.busy.set(true);
    this.service.remove(group.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.deleting.set(null);
        this.notifications.success(`El grupo «${group.name}» se eliminó.`);
      },
      error: (error: AppError) => {
        this.busy.set(false);
        this.deleting.set(null);
        this.notifications.error(error.userMessage || 'No se pudo eliminar. Inténtalo de nuevo.');
        this.load();
      },
    });
  }
}
