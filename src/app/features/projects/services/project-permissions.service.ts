import { Injectable, inject } from '@angular/core';

import { PermissionService } from '@core/permissions/services/permission.service';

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

  canArchive(): boolean {
    return this.allows('projects:archive');
  }

  private allows(permission: string): boolean {
    const granted = this.permissions.backendPermissions();
    return !granted.length || granted.includes(permission);
  }
}
