import {
  ChangeDetectionStrategy,
  Component,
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

import type {
  CreateEmployeeDto,
  Employee,
  UpdateEmployeeDto,
} from '../../models/employee.model';
import { ButtonComponent } from '@shared/components/button/button.component';
import { trackChanges } from '@shared/utils/unsaved-changes';

@Component({
  selector: 'sg-employee-form-modal',
  standalone: true,
  imports: [ButtonComponent, CommonModule, FormsModule, IconComponent, SelectComponent],
  templateUrl: './employee-form-modal.component.html',
  styleUrl: './employee-form-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmployeeFormModalComponent {
  readonly isOpen = input<boolean>(false);
  readonly employeeToEdit = input<Employee | null>(null);

  readonly projects = input<Employee['assignedProjects']>([]);
  readonly roleOptions = input<readonly SelectOption[]>([]);

  readonly close = output<void>();
  readonly save = output<CreateEmployeeDto | UpdateEmployeeDto>();

  // Form signals
  readonly email = signal('');
  readonly roleCode = signal('employee');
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

  private readonly changes = trackChanges(() => [
    this.email(),
    this.roleCode(),
    this.phone(),
    this.roleTitle(),
    this.specialty(),
    [...this.selectedProjectIds()].sort(),
  ], () => this.isOpen());

  constructor() {
    effect(() => {
      const emp = this.employeeToEdit();
      this.isOpen();
      this.email.set(emp?.email ?? '');
      this.roleCode.set('employee');
      this.phone.set(emp?.phone ?? '');
      this.roleTitle.set(emp?.roleTitle ?? '');
      this.specialty.set(emp?.specialty ?? '');
      this.selectedProjectIds.set(emp?.assignedProjects.map((p) => p.id) ?? []);
      this.errorMessage.set('');
      this.changes.start();
    });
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
      this.save.emit({
        id: editing.id,
        phone: this.phone().trim(),
        roleTitle: this.roleTitle().trim(),
        specialty: this.specialty().trim(),
        projectIds: this.selectedProjectIds(),
      });
      return;
    }

    const email = this.email().trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      this.errorMessage.set('Ingresa un correo electrónico válido.');
      return;
    }
    this.errorMessage.set('');
    this.save.emit({ email, roleCode: this.roleCode() });
  }

  onClose(): void {
    this.changes.leave(() => this.close.emit());
  }
}
