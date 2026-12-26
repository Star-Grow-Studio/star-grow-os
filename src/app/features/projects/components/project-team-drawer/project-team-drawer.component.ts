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
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IconComponent } from '@shared/components/icon/icon.component';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import type { ProjectItem, SaveProjectTeamMemberDto } from '../../models/project.model';
import {
  ProjectTeamDirectoryService,
  type TeamDirectoryPerson,
} from '../../services/project-team-directory.service';
import { TEAM_AVATAR_PALETTE } from '../../utils/project-mutations.util';
import { SheetDragDirective } from '@shared/directives/sheet-drag.directive';

interface DirectoryPerson {
  readonly id: string;
  readonly name: string;
  readonly initials: string;
  readonly defaultRole: string;
  readonly colorBg: string;
  readonly colorText: string;
}

interface RosterMemberItem extends DirectoryPerson {
  readonly selected: boolean;
  readonly assignedRole: string;
  readonly taskCount: number;
}

/** Ciclo de vida del directorio real (`GET /users`). */
type DirectoryState = 'idle' | 'loading' | 'ready' | 'error';

const PROJECT_ROLES: readonly string[] = [
  'Responsable del proyecto',
  'Coordinación técnica',
  'Supervisión de obra',
  'Residente de obra',
  'Seguridad y SST',
  'Control de calidad',
  'Especialista técnico',
  'Colaborador de campo',
];

@Component({
  selector: 'sg-project-team-drawer',
  standalone: true,
  imports: [SkeletonComponent, SheetDragDirective, CommonModule, FormsModule, IconComponent, SelectComponent],
  templateUrl: './project-team-drawer.component.html',
  styleUrl: './project-team-drawer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectTeamDrawerComponent {
  private readonly directoryService = inject(ProjectTeamDirectoryService);

  readonly isOpen = input<boolean>(false);
  readonly project = input.required<ProjectItem>();

  readonly closeDrawer = output<void>();
  readonly teamSaved = output<readonly SaveProjectTeamMemberDto[]>();

  /** Directorio real de la empresa (`GET /users`), sin datos fijos en el cliente. */
  protected readonly directory = signal<readonly DirectoryPerson[]>([]);
  protected readonly directoryState = signal<DirectoryState>('idle');
  /** `true` cuando el usuario ya tocó el roster: la llegada del directorio no lo pisa. */
  private rosterDirty = false;

  protected readonly searchQuery = signal('');
  protected readonly roster = signal<readonly RosterMemberItem[]>([]);
  protected readonly isAddingCustom = signal(false);
  protected readonly customName = signal('');
  protected readonly customRole = signal('Colaborador de campo');
  protected readonly customError = signal<string | null>(null);

  protected readonly roleSelectOptions: readonly SelectOption[] = PROJECT_ROLES.map((role) => ({
    value: role,
    label: role,
  }));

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
        if (this.directoryState() === 'idle') this.loadDirectory();
      } else if (this.directoryState() !== 'idle') {
        this.directoryState.set('idle');
      }
    });

    // (Re)construye el roster al abrir y cuando llega el directorio, salvo que ya se haya editado.
    effect(() => {
      if (!this.isOpen()) {
        this.rosterDirty = false;
        return;
      }
      if (this.rosterDirty) return;
      this.initializeRoster();
    });
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.isOpen()) {
      this.onClose();
    }
  }

  protected onClose(): void {
    this.closeDrawer.emit();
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
    if (PROJECT_ROLES.includes(currentRole)) {
      return this.roleSelectOptions;
    }
    return [{ value: currentRole, label: currentRole }, ...this.roleSelectOptions];
  }

  protected toggleCustomForm(): void {
    this.isAddingCustom.update((curr) => !curr);
    this.customError.set(null);
  }

  protected addCustomMember(): void {
    const name = this.customName().trim();
    if (!name) {
      this.customError.set('Ingresa el nombre del colaborador.');
      return;
    }
    this.rosterDirty = true;

    const exists = this.roster().find((m) => m.name.toLowerCase() === name.toLowerCase());
    if (exists) {
      this.roster.update((list) =>
        list.map((m) =>
          m.id === exists.id ? { ...m, selected: true, assignedRole: this.customRole() } : m,
        ),
      );
      this.resetCustomForm();
      return;
    }

    const newItem: RosterMemberItem = {
      id: `custom-${Date.now()}`,
      name,
      initials: this.extractInitials(name),
      defaultRole: this.customRole(),
      assignedRole: this.customRole(),
      colorBg: '#f3f2fe',
      colorText: '#6155e5',
      selected: true,
      taskCount: 0,
    };

    this.roster.update((list) => [newItem, ...list]);
    this.resetCustomForm();
  }

  protected clearSearch(): void {
    this.searchQuery.set('');
  }

  /** Vuelve a intentar cargar el directorio tras un fallo. */
  protected retryDirectory(): void {
    this.directoryState.set('idle');
  }

  protected onSave(): void {
    const selectedMembers: SaveProjectTeamMemberDto[] = this.roster()
      .filter((m) => m.selected)
      .map((m) => ({
        name: m.name,
        role: m.assignedRole,
      }));

    this.teamSaved.emit(selectedMembers);
    this.onClose();
  }

  protected isProjectOwner(name: string): boolean {
    const owner = this.project().owner?.trim().toLowerCase();
    return Boolean(owner && name.trim().toLowerCase() === owner);
  }

  private initializeRoster(): void {
    const p = this.project();
    const existingTeam = p.team ?? [];
    const seen = new Set<string>();
    const items: RosterMemberItem[] = [];

    // 1. Incluir miembros ya asignados primero
    for (const member of existingTeam) {
      seen.add(member.name.toLowerCase());
      items.push({
        id: member.id,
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

    // 2. Si el dueño del proyecto no está en el directorio estándar ni en el equipo, incluirlo disponible
    if (p.owner?.trim() && !seen.has(p.owner.trim().toLowerCase())) {
      const inDirectory = this.directory().find(
        (d) => d.name.toLowerCase() === p.owner.trim().toLowerCase(),
      );
      if (!inDirectory) {
        seen.add(p.owner.trim().toLowerCase());
        items.push({
          id: `owner-${p.id}`,
          name: p.owner.trim(),
          initials: this.extractInitials(p.owner),
          defaultRole: 'Responsable del proyecto',
          assignedRole: 'Responsable del proyecto',
          colorBg: '#e7f5ff',
          colorText: '#0d99ff',
          selected: existingTeam.length === 0,
          taskCount: 0,
        });
      }
    }

    // 3. Resto del directorio de colaboradores
    for (const person of this.directory()) {
      if (seen.has(person.name.toLowerCase())) continue;
      seen.add(person.name.toLowerCase());

      const preselectOwner = existingTeam.length === 0 && this.isProjectOwner(person.name);
      items.push({
        ...person,
        selected: preselectOwner,
        assignedRole: person.defaultRole,
        taskCount: 0,
      });
    }

    this.roster.set(items);
    this.searchQuery.set('');
    this.resetCustomForm();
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
      name: person.name,
      initials: this.extractInitials(person.name),
      defaultRole: person.role,
      colorBg: palette.bg,
      colorText: palette.text,
    };
  }

  private resetCustomForm(): void {
    this.isAddingCustom.set(false);
    this.customName.set('');
    this.customRole.set('Colaborador de campo');
    this.customError.set(null);
  }

  private extractInitials(fullName: string): string {
    const parts = fullName.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'SG';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
}
