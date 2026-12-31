import { ChangeDetectionStrategy, Component, HostListener, OnInit, inject, input, output, signal } from '@angular/core';
import type { Observable } from 'rxjs';

import { ButtonComponent } from '@shared/components/button/button.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';
import type { AppError } from '@shared/models/app-error.model';
import { trackChanges } from '@shared/utils/unsaved-changes';

import type { ProjectItem, ProjectRole } from '../../models/project.model';
import { ProjectWorkService } from '../../services/project-work.service';

/** Cargos de un proyecto: crear, renombrar, quitar y desactivar. Cada cambio se guarda al momento. Montar con `@if`. */
@Component({
  selector: 'sg-project-roles-drawer',
  imports: [ButtonComponent, IconComponent, SkeletonComponent],
  templateUrl: './project-roles-drawer.component.html',
  styleUrls: ['../project-dialog.scss', './project-roles-drawer.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectRolesDrawerComponent implements OnInit {
  private readonly service = inject(ProjectWorkService);

  readonly project = input.required<ProjectItem>();
  readonly closeDrawer = output<void>();

  protected readonly roles = this.service.roles;
  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly newName = signal('');
  protected readonly editing = signal<{ readonly id: string; readonly name: string } | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  private readonly changes = trackChanges(() => {
    const editing = this.editing();
    const saved = this.roles().find((role) => role.id === editing?.id)?.name;
    return [this.newName().trim(), editing && editing.name.trim() !== saved ? editing.name : null];
  });

  ngOnInit(): void {
    this.changes.start();
    this.load();
  }

  protected load(): void {
    this.state.set('loading');
    this.service.loadRoles(this.project().id).subscribe({
      next: () => this.state.set('ready'),
      error: () => this.state.set('error'),
    });
  }

  @HostListener('document:keydown.escape')
  protected close(): void {
    if (!this.busy()) this.changes.leave(() => this.closeDrawer.emit());
  }

  protected add(): void {
    const name = this.newName().trim();
    if (!name) return this.error.set('Escribe el nombre del cargo.');
    this.run(this.service.createRole(this.project().id, name), () => this.newName.set(''));
  }

  protected startEdit({ id, name }: ProjectRole): void {
    this.error.set(null);
    this.editing.set({ id, name });
  }

  protected saveEdit(role: ProjectRole): void {
    const name = this.editing()?.name.trim() ?? '';
    if (!name) return this.error.set('El nombre no puede quedar vacío.');
    if (name === role.name) return this.editing.set(null);
    this.run(this.service.updateRole(this.project().id, role.id, { name }), () => this.editing.set(null));
  }

  protected toggle(role: ProjectRole): void {
    this.run(this.service.updateRole(this.project().id, role.id, { active: !role.active }));
  }

  protected remove(role: ProjectRole): void {
    this.run(this.service.removeRole(this.project().id, role.id));
  }

  private run(request: Observable<unknown>, done: () => void = () => undefined): void {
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
