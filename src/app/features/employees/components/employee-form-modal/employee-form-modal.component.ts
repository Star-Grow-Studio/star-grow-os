import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '@shared/components/icon/icon.component';

import type {
  CreateEmployeeDto,
  Employee,
  UpdateEmployeeDto,
} from '../../models/employee.model';
import { ButtonComponent } from '@shared/components/button/button.component';
import { trackChanges } from '@shared/utils/unsaved-changes';
import type { PermissionGroup } from '../../models/group.model';
import { GroupPickerComponent } from '../group-picker/group-picker.component';

const names = (groups: readonly PermissionGroup[]): string => groups.map((g) => g.name).join(', ');

@Component({
  selector: 'sg-employee-form-modal',
  standalone: true,
  imports: [ButtonComponent, CommonModule, FormsModule, IconComponent, GroupPickerComponent],
  templateUrl: './employee-form-modal.component.html',
  styleUrl: './employee-form-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmployeeFormModalComponent {
  readonly isOpen = input<boolean>(false);
  readonly employeeToEdit = input<Employee | null>(null);

  readonly projects = input<Employee['assignedProjects']>([]);
  readonly groups = input<readonly PermissionGroup[]>([]);
  readonly canEditProfile = input(false);
  readonly canChangeGroups = input(false);

  readonly close = output<void>();
  readonly save = output<CreateEmployeeDto | UpdateEmployeeDto>();

  // Form signals
  readonly email = signal('');
  readonly groupIds = signal<readonly string[]>([]);
  readonly phone = signal('');
  readonly roleTitle = signal('');
  readonly specialty = signal('');
  readonly selectedProjectIds = signal<readonly string[]>([]);
  readonly errorMessage = signal('');

  /** Los de su equipo se cambian en cada proyecto, no aquí. */
  protected readonly teamProjects = computed(() => this.employeeToEdit()?.assignedProjects.filter((p) => p.position) ?? []);
  protected readonly otherProjects = computed(() =>
    this.projects().filter((p) => !this.teamProjects().some((t) => t.id === p.id)),
  );

  /** Grupos marcados que dejan ver proyectos; sigue lo que se elige antes de guardar. */
  private readonly viewingGroups = computed(() =>
    this.groups().filter((g) => this.groupIds().includes(g.id) && (g.isAdmin || g.permissions.includes('projects:read'))),
  );
  /** Grupos que dejan ver todos los proyectos. */
  protected readonly allProjectsBy = computed(() => names(this.viewingGroups().filter((g) => g.allProjects)));
  /** Sin permiso para consultar los grupos solo se sabe si ve todos. */
  protected readonly seesAll = computed(
    () => !!this.allProjectsBy() || (!this.groups().length && !!this.employeeToEdit()?.seesAllProjects),
  );
  protected readonly groupProjects = computed(() =>
    this.projects().flatMap((project) => {
      const by = names(this.viewingGroups().filter((g) => !g.allProjects && g.projectIds.includes(project.id)));
      return by ? [{ ...project, by }] : [];
    }),
  );
  protected readonly workProjects = computed(() => this.employeeToEdit()?.workProjects ?? []);

  private readonly changes = trackChanges(() => [
    this.email(),
    [...this.groupIds()].sort(),
    this.phone(),
    this.roleTitle(),
    this.specialty(),
    [...this.selectedProjectIds()].sort(),
  ], () => this.isOpen());

  /** Al invitar, solo los grupos a los que uno puede sumar personas. */
  protected readonly groupChoices = computed(() =>
    this.employeeToEdit() ? this.groups() : this.groups().filter((group) => group.assignable),
  );
  /** Solo se le cambian los grupos a quien está por completo dentro de los que uno puede asignar. */
  protected readonly groupsLocked = computed(() => {
    const current = this.employeeToEdit()?.groups ?? [];
    return current.some(({ id }) => !this.groups().find((group) => group.id === id)?.assignable);
  });

  constructor() {
    effect(() => {
      const emp = this.employeeToEdit();
      this.isOpen();
      this.email.set(emp?.email ?? '');
      // Los grupos pueden llegar con el formulario abierto: no se pisa lo que ya se eligió.
      const suggested = untracked(this.groups).find((group) => group.isDefault && group.assignable);
      this.groupIds.set(emp ? emp.groups.map((g) => g.id) : suggested ? [suggested.id] : []);
      this.phone.set(emp?.phone ?? '');
      this.roleTitle.set(emp?.jobTitle ?? '');
      this.specialty.set(emp?.specialty ?? '');
      this.selectedProjectIds.set(emp?.assignedProjects.map((p) => p.id) ?? []);
      this.errorMessage.set('');
      this.changes.start();
    });
  }

  /** Por qué ya ve un proyecto que no se le ha marcado. */
  protected seenBy(id: string): string {
    const by = this.groupProjects().find((p) => p.id === id)?.by;
    if (by) return `Ya lo ve por ${by}`;
    return this.workProjects().some((p) => p.id === id) ? 'Ya lo ve por sus asignaciones' : '';
  }

  isProjectSelected(id: string): boolean {
    return this.selectedProjectIds().includes(id);
  }

  toggleProject(id: string): void {
    this.selectedProjectIds.update((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]));
  }

  onSubmit(): void {
    const editing = this.employeeToEdit();
    if (editing) {
      const before = editing.groups.map((group) => group.id);
      const after = this.groupIds();
      const groupsChanged = after.length !== before.length || after.some((id) => !before.includes(id));
      this.save.emit({
        id: editing.id,
        ...(this.canEditProfile() && {
          profile: {
            phone: this.phone().trim(),
            jobTitle: this.roleTitle().trim(),
            specialty: this.specialty().trim(),
            projectIds: this.selectedProjectIds(),
          },
        }),
        ...(groupsChanged && { groupIds: after }),
      });
      return;
    }

    const email = this.email().trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      this.errorMessage.set('Ingresa un correo electrónico válido.');
      return;
    }
    if (!this.groupIds().length) {
      this.errorMessage.set('Elige al menos un grupo: de él salen los permisos.');
      return;
    }
    this.errorMessage.set('');
    this.save.emit({ email, groupIds: this.groupIds() });
  }

  onClose(): void {
    this.changes.leave(() => this.close.emit());
  }
}
