import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';

import { IconComponent } from '@shared/components/icon/icon.component';
import type { AppError } from '@shared/models/app-error.model';

import type { ProjectRole } from '../../models/project.model';
import { ProjectWorkService } from '../../services/project-work.service';

/** Crear, renombrar y desactivar los tipos de colaborador de la empresa. Cada cambio se guarda al momento. */
@Component({
  selector: 'sg-project-roles-panel',
  imports: [IconComponent],
  templateUrl: './project-roles-panel.component.html',
  styleUrl: './project-roles-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectRolesPanelComponent {
  private readonly service = inject(ProjectWorkService);

  readonly renamed = output<{ readonly from: string; readonly to: string }>();

  protected readonly roles = this.service.roles;
  protected readonly newName = signal('');
  protected readonly editing = signal<{ readonly id: string; readonly name: string } | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected add(): void {
    const name = this.newName().trim();
    if (!name) return this.error.set('Escribe el nombre del tipo de colaborador.');
    this.run(this.service.createRole(name), () => this.newName.set(''));
  }

  protected startEdit(role: ProjectRole): void {
    this.error.set(null);
    this.editing.set({ id: role.id, name: role.name });
  }

  protected saveEdit(role: ProjectRole): void {
    const name = this.editing()?.name.trim() ?? '';
    if (!name) return this.error.set('El nombre no puede quedar vacío.');
    if (name === role.name) return this.editing.set(null);
    this.run(this.service.updateRole(role.id, { name }), () => {
      this.editing.set(null);
      this.renamed.emit({ from: role.name, to: name });
    });
  }

  protected toggle(role: ProjectRole): void {
    this.run(this.service.updateRole(role.id, { active: !role.active }));
  }

  private run(request: ReturnType<ProjectWorkService['createRole']>, done: () => void = () => undefined): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    request.subscribe({
      next: () => {
        this.busy.set(false);
        done();
      },
      error: (error: AppError) => {
        this.busy.set(false);
        this.error.set(error.userMessage || 'No se pudo guardar. Inténtalo de nuevo.');
      },
    });
  }
}
