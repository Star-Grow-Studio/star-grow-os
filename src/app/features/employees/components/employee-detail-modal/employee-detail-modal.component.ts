import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { IconComponent } from '@shared/components/icon/icon.component';
import { BadgeComponent } from '@shared/components/badge/badge.component';

import type { Employee, EmployeeStatus } from '../../models/employee.model';
import { EMPLOYEE_STATUS_MAP } from '../../models/employee.model';
import { ButtonComponent } from '@shared/components/button/button.component';

@Component({
  selector: 'sg-employee-detail-modal',
  standalone: true,
  imports: [ButtonComponent, CommonModule, IconComponent, BadgeComponent],
  templateUrl: './employee-detail-modal.component.html',
  styleUrl: './employee-detail-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmployeeDetailModalComponent {
  readonly isOpen = input<boolean>(false);
  readonly employee = input<Employee | null>(null);
  readonly canEdit = input(false);
  /** Con permiso para dar o quitar el acceso, y nunca sobre uno mismo. */
  readonly canChangeStatus = input(false);

  readonly close = output<void>();
  readonly edit = output<Employee>();
  readonly toggleStatus = output<{ id: string; newStatus: EmployeeStatus }>();

  getStatusMeta(status: EmployeeStatus) {
    return EMPLOYEE_STATUS_MAP[status];
  }

  getInitials(name: string): string {
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return (name.slice(0, 2) || 'OP').toUpperCase();
  }

  onClose(): void {
    this.close.emit();
  }

  onEdit(): void {
    const emp = this.employee();
    if (emp) this.edit.emit(emp);
  }

  onChangeStatus(newStatus: EmployeeStatus): void {
    const emp = this.employee();
    if (emp) {
      this.toggleStatus.emit({ id: emp.id, newStatus });
    }
  }
}
