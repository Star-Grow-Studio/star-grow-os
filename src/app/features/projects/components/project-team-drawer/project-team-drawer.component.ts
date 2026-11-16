import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IconComponent } from '@shared/components/icon/icon.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import type { ProjectItem, SaveProjectTeamMemberDto } from '../../models/project.model';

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

const ORGANIZATION_DIRECTORY: readonly DirectoryPerson[] = [
  {
    id: 'dir-1',
    name: 'Carlos Pérez',
    initials: 'CP',
    defaultRole: 'Responsable del proyecto',
    colorBg: '#e7f5ff',
    colorText: '#0d99ff',
  },
  {
    id: 'dir-2',
    name: 'Laura Gómez',
    initials: 'LG',
    defaultRole: 'Coordinación técnica',
    colorBg: '#e6f7f0',
    colorText: '#109b74',
  },
  {
    id: 'dir-3',
    name: 'Andrés Ruiz',
    initials: 'AR',
    defaultRole: 'Supervisión de obra',
    colorBg: '#f8efe2',
    colorText: '#8c6b3d',
  },
  {
    id: 'dir-4',
    name: 'Sofía Martínez',
    initials: 'SM',
    defaultRole: 'Residente de obra',
    colorBg: '#f3f2fe',
    colorText: '#6155e5',
  },
  {
    id: 'dir-5',
    name: 'Mateo Vargas',
    initials: 'MV',
    defaultRole: 'Seguridad y SST',
    colorBg: '#e7f5ff',
    colorText: '#0d99ff',
  },
  {
    id: 'dir-6',
    name: 'Camila Herrera',
    initials: 'CH',
    defaultRole: 'Control de calidad',
    colorBg: '#e6f7f0',
    colorText: '#109b74',
  },
];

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
  imports: [CommonModule, FormsModule, IconComponent, SelectComponent],
  templateUrl: './project-team-drawer.component.html',
  styleUrl: './project-team-drawer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectTeamDrawerComponent {
  readonly isOpen = input<boolean>(false);
  readonly project = input.required<ProjectItem>();

  readonly closeDrawer = output<void>();
  readonly teamSaved = output<readonly SaveProjectTeamMemberDto[]>();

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
    effect(() => {
      if (this.isOpen()) {
        this.initializeRoster();
      }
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
    this.roster.update((list) =>
      list.map((m) => (m.id === memberId ? { ...m, selected: !m.selected } : m)),
    );
  }

  protected updateMemberRole(memberId: string, role: string): void {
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
      const inDirectory = ORGANIZATION_DIRECTORY.find(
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
    for (const person of ORGANIZATION_DIRECTORY) {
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
