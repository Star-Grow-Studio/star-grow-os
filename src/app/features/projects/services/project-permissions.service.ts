import { Injectable, inject } from '@angular/core';

import { PermissionService } from '@core/permissions/services/permission.service';

import type { ProjectItem } from '../models/project.model';

/**
 * Qué acciones sobre proyectos mostrar. El backend es quien las autoriza. Sin permisos de la
 * API (modo mock) se muestran todas.
 */
@Injectable({ providedIn: 'root' })
export class ProjectPermissionsService {
  private readonly permissions = inject(PermissionService);

  canCreate(): boolean {
    return this.allows('projects:create');
  }

  canUpdate(): boolean {
    return this.allows('projects:update');
  }

  canAssign(): boolean {
    return this.allows('assignments:create');
  }

  canArchive(): boolean {
    return this.allows('projects:archive');
  }

  /** Lo que puede hacer en un proyecto concreto; mientras no se sabe, decide el permiso general. */
  can(project: ProjectItem | null | undefined, permission: string): boolean {
    return project?.actions ? project.actions.includes(permission) : this.allows(permission);
  }

  private allows(permission: string): boolean {
    const granted = this.permissions.backendPermissions();
    return !granted.length || granted.includes(permission);
  }
}
