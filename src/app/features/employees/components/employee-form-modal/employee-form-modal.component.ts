import {
  ChangeDetectionStrategy,
  Component,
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
  EmployeeStatus,
  UpdateEmployeeDto,
} from '../../models/employee.model';

@Component({
  selector: 'sg-employee-form-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent, SelectComponent],
  templateUrl: './employee-form-modal.component.html',
  styleUrl: './employee-form-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmployeeFormModalComponent {
  readonly isOpen = input<boolean>(false);
  readonly employeeToEdit = input<Employee | null>(null);

  readonly close = output<void>();
  readonly save = output<CreateEmployeeDto | UpdateEmployeeDto>();

  // Form signals
  readonly name = signal('');
  readonly email = signal('');
  readonly phone = signal('');
  readonly roleTitle = signal('');
  readonly specialty = signal('');
  readonly status = signal<EmployeeStatus>('active');
  readonly selectedProjectIds = signal<string[]>(['p-1']);
  readonly errorMessage = signal('');

  readonly statusOptions: readonly SelectOption[] = [
    { value: 'active', label: 'Disponible (Activo)' },
    { value: 'in_field', label: 'En campo (Operando)' },
    { value: 'inactive', label: 'Inactivo / Licencia' },
  ];

  readonly availableProjects = [
    { id: 'p-1', name: 'Conjunto Residencial Nuvolí 53', code: 'NUV-53' },
    { id: 'p-2', name: 'Centro Empresarial Connecta', code: 'CON-02' },
    { id: 'p-3', name: 'Torre Médica Sanitas', code: 'TMS-10' },
  ];

  constructor() {
    effect(() => {
      const emp = this.employeeToEdit();
      if (emp) {
        this.name.set(emp.name);
        this.email.set(emp.email);
        this.phone.set(emp.phone);
        this.roleTitle.set(emp.roleTitle);
        this.specialty.set(emp.specialty);
        this.status.set(emp.status);
        this.selectedProjectIds.set(emp.assignedProjects.map((p) => p.id));
      } else {
        this.name.set('');
        this.email.set('');
        this.phone.set('');
        this.roleTitle.set('');
        this.specialty.set('Estructuras y Concreto');
        this.status.set('active');
        this.selectedProjectIds.set(['p-1']);
      }
      this.errorMessage.set('');
    });
  }

  isProjectSelected(id: string): boolean {
    return this.selectedProjectIds().includes(id);
  }

  toggleProject(id: string): void {
    const current = this.selectedProjectIds();
    if (current.includes(id)) {
      if (current.length > 1) {
        this.selectedProjectIds.set(current.filter((item) => item !== id));
      }
    } else {
      this.selectedProjectIds.set([...current, id]);
    }
  }

  onSubmit(): void {
    const n = this.name().trim();
    const e = this.email().trim();
    const p = this.phone().trim();
    const r = this.roleTitle().trim();
    const s = this.specialty().trim();

    if (!n) {
      this.errorMessage.set('Por favor ingresa el nombre completo del colaborador.');
      return;
    }

    if (!e || !e.includes('@')) {
      this.errorMessage.set('Por favor ingresa un correo electrónico corporativo válido.');
      return;
    }

    if (!p) {
      this.errorMessage.set('Por favor ingresa un número de teléfono de contacto.');
      return;
    }

    if (!r) {
      this.errorMessage.set('Por favor especifica el cargo o puesto del colaborador.');
      return;
    }

    if (this.selectedProjectIds().length === 0) {
      this.errorMessage.set('Debes asignar al menos un proyecto operativo.');
      return;
    }

    this.errorMessage.set('');

    const editing = this.employeeToEdit();
    if (editing) {
      this.save.emit({
        id: editing.id,
        name: n,
        email: e,
        phone: p,
        roleTitle: r,
        specialty: s,
        status: this.status(),
        projectIds: this.selectedProjectIds(),
      });
    } else {
      this.save.emit({
        name: n,
        email: e,
        phone: p,
        roleTitle: r,
        specialty: s,
        status: this.status(),
        projectIds: this.selectedProjectIds(),
      });
    }
  }

  onClose(): void {
    this.close.emit();
  }
}
