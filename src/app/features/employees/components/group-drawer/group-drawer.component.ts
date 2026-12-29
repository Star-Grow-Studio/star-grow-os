import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EMPTY, concat, defer } from 'rxjs';

import { SessionService } from '@core/auth/services/session.service';
import { PermissionService } from '@core/permissions/services/permission.service';
import { AvatarComponent } from '@shared/components/avatar/avatar.component';
import { ButtonComponent } from '@shared/components/button/button.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import { SegmentedComponent, type SegmentedOption } from '@shared/components/segmented/segmented.component';
import { SheetDragDirective } from '@shared/directives/sheet-drag.directive';
import type { AppError } from '@shared/models/app-error.model';
import { trackChanges } from '@shared/utils/unsaved-changes';

import {
  toggleModule,
  togglePermission,
  type GroupDraft,
  type GroupModule,
  type GroupPerson,
  type PermissionGroup,
} from '../../models/group.model';
import { GroupsService } from '../../services/groups.service';
import { GroupPickerComponent } from '../group-picker/group-picker.component';

type DrawerTab = 'permissions' | 'people';

const sameItems = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((item) => b.includes(item));

/** Configuración de un grupo: datos, permisos por pantalla y usuarios. Montar con `@if`. */
@Component({
  selector: 'sg-group-drawer',
  imports: [
    AvatarComponent,
    ButtonComponent,
    FormsModule,
    GroupPickerComponent,
    IconComponent,
    SegmentedComponent,
    SheetDragDirective,
  ],
  templateUrl: './group-drawer.component.html',
  styleUrl: './group-drawer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GroupDrawerComponent implements OnInit {
  private readonly service = inject(GroupsService);
  private readonly selfId = inject(SessionService).user()?.id;
  private readonly canAssign = inject(PermissionService).hasBackendPermission('users:assign-role');

  /** `null` para crear uno. */
  readonly group = input.required<PermissionGroup | null>();
  /** `null` si quien configura no puede ver a las personas. */
  readonly people = input.required<readonly GroupPerson[] | null>();
  /** Nombre del grupo si se guardó; `null` si se cerró sin guardar. */
  readonly closed = output<string | null>();

  protected readonly tab = signal<DrawerTab>('permissions');
  protected readonly name = signal('');
  protected readonly description = signal('');
  protected readonly permissions = signal<readonly string[]>([]);
  protected readonly assignableIds = signal<readonly string[]>([]);
  protected readonly isDefault = signal(false);
  protected readonly memberIds = signal<readonly string[]>([]);
  protected readonly search = signal('');
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  /** Lo que hay en el servidor; tras crear el grupo deja de ser nulo aunque falle el paso siguiente. */
  private readonly saved = signal<PermissionGroup | null>(null);

  private readonly changes = trackChanges(() => [
    this.draft(),
    [...this.memberIds()].sort(),
  ]);

  protected readonly modules = this.service.modules;
  protected readonly editable = computed(() => {
    const group = this.group();
    return group ? group.editable : this.service.canCreate();
  });
  /** Un grupo recién creado solo lo llena quien podría asignarlo después. */
  protected readonly canChangePeople = computed(() => {
    const group = this.group();
    return this.canAssign && (group ? group.assignable : this.creatorCanAssign());
  });
  protected readonly readOnly = computed(() => !this.editable() && !this.canChangePeople());

  protected readonly tabs = computed<readonly SegmentedOption[]>(() => [
    { value: 'permissions', label: 'Permisos' },
    { value: 'people', label: `Usuarios (${this.memberIds().length})` },
  ]);
  protected readonly showPeople = computed(
    () => this.people() !== null && (this.group() !== null || this.canChangePeople()),
  );
  /** A Administradores solo suma gente un administrador, así que no se ofrece. */
  protected readonly targets = computed(() =>
    this.service.groups().filter((group) => !group.isAdmin && group.id !== this.saved()?.id),
  );

  protected readonly visiblePeople = computed(() => {
    const query = this.search().trim().toLowerCase();
    const initial = this.saved()?.memberIds ?? [];
    return (this.people() ?? [])
      // Quien ya no tiene acceso solo aparece si sigue en el grupo, para poder quitarlo.
      .filter((person) => person.status === 'active' || initial.includes(person.id))
      .filter((person) => !query || `${person.name} ${person.email}`.toLowerCase().includes(query))
      .map((person) => ({ ...person, isSelf: person.id === this.selfId, wasIn: initial.includes(person.id) }))
      .sort((a, b) => Number(b.wasIn) - Number(a.wasIn));
  });

  ngOnInit(): void {
    const group = this.group();
    this.saved.set(group);
    this.name.set(group?.name ?? '');
    this.description.set(group?.description ?? '');
    this.permissions.set(group?.permissions ?? []);
    this.assignableIds.set(group?.assignableGroupIds ?? []);
    this.isDefault.set(group?.isDefault ?? false);
    this.memberIds.set(group?.memberIds ?? []);
    this.changes.start();
  }

  @HostListener('document:keydown.escape')
  protected close(): void {
    if (!this.saving()) this.changes.leave(() => this.closed.emit(null));
  }

  protected setTab(value: string): void {
    this.tab.set(value as DrawerTab);
  }

  protected toggle(module: GroupModule, code: string): void {
    this.permissions.update((selected) => togglePermission(module, selected, code));
  }

  protected toggleAll(module: GroupModule): void {
    this.permissions.update((selected) => toggleModule(module, selected));
  }

  protected countIn(module: GroupModule): number {
    return module.permissions.filter((p) => this.permissions().includes(p.code)).length;
  }

  protected isComplete(module: GroupModule): boolean {
    return module.permissions.every((p) => !p.grantable || this.permissions().includes(p.code));
  }

  protected canToggleAny(module: GroupModule): boolean {
    return module.permissions.some((p) => p.grantable);
  }

  protected togglePerson(id: string): void {
    this.memberIds.update((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]));
  }

  protected save(): void {
    if (this.saving()) return;
    const draft = this.draft();
    if (this.editable() && draft.name.length < 2) {
      this.tab.set('permissions');
      this.error.set('Escribe el nombre del grupo (al menos 2 letras).');
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    concat(
      defer(() => this.saveGroup(draft)),
      defer(() => this.savePeople()),
    ).subscribe({
      error: (error: AppError) => {
        this.saving.set(false);
        this.error.set(error.userMessage || 'No se pudo guardar. Inténtalo de nuevo.');
        // Los datos del grupo pudieron quedar guardados aunque fallara lo de los usuarios.
        const saved = this.saved();
        if (saved) {
          this.saved.set(this.service.groups().find((group) => group.id === saved.id) ?? saved);
        }
      },
      complete: () => {
        this.saving.set(false);
        this.changes.discard();
        this.closed.emit(draft.name);
      },
    });
  }

  private saveGroup(draft: GroupDraft) {
    const saved = this.saved();
    if (!this.editable() || (saved && this.sameDraft(saved, draft))) return EMPTY;
    if (saved) return this.service.update(saved.id, draft);
    return defer(() => {
      const known = new Set(this.service.groups().map((group) => group.id));
      return concat(
        this.service.create(draft),
        defer(() => {
          this.saved.set(this.service.groups().find((group) => !known.has(group.id)) ?? null);
          return EMPTY;
        }),
      );
    });
  }

  private savePeople() {
    const saved = this.saved();
    if (!saved || !this.canChangePeople()) return EMPTY;
    const add = this.memberIds().filter((id) => !saved.memberIds.includes(id));
    const remove = saved.memberIds.filter((id) => !this.memberIds().includes(id));
    return add.length || remove.length ? this.service.changeMembers(saved.id, add, remove) : EMPTY;
  }

  private draft(): GroupDraft {
    return {
      name: this.name().trim(),
      description: this.description().trim(),
      permissions: this.permissions(),
      assignableGroupIds: this.assignableIds(),
      isDefault: this.isDefault(),
    };
  }

  private sameDraft(group: PermissionGroup, draft: GroupDraft): boolean {
    return (
      group.name === draft.name &&
      group.description === draft.description &&
      group.isDefault === draft.isDefault &&
      sameItems(group.permissions, draft.permissions) &&
      sameItems(group.assignableGroupIds, draft.assignableGroupIds)
    );
  }

  /** El administrador puede asignar cualquiera, también el de administradores. */
  private creatorCanAssign(): boolean {
    return this.service.groups().some((group) => group.isAdmin && group.assignable);
  }
}
