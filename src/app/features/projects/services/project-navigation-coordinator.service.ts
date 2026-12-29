import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

import { UnsavedChangesService } from '@shared/utils/unsaved-changes';

export type ProjectAreasAction = 'view-areas' | 'create-area';

/**
 * Coordinador de navegación para áreas y subáreas.
 *
 * Flujo:
 * - Si hay un proyecto abierto en la ruta actual (/app/projects/:id o :id/areas),
 *   navega directamente sobre ese proyecto.
 * - Si no hay ninguno abierto (dashboard, listado general, asignaciones, etc.),
 *   despliega una modal para seleccionar el proyecto a gestionar.
 */
@Injectable({
  providedIn: 'root',
})
export class ProjectNavigationCoordinator {
  private router: Router | null = null;
  private unsavedChanges: UnsavedChangesService | null = null;

  readonly isPickerOpen = signal(false);
  readonly pickerTargetAction = signal<ProjectAreasAction>('view-areas');

  constructor() {
    try {
      this.router = inject(Router, { optional: true });
      this.unsavedChanges = inject(UnsavedChangesService);
    } catch {
      this.router = null;
    }
  }

  setRouter(router: Router): void {
    this.router = router;
  }

  /**
   * Obtiene el ID del proyecto actualmente abierto si la ruta activa corresponde
   * a un detalle o submódulo de proyecto (ej. /app/projects/:id).
   */
  getActiveProjectId(): string | null {
    const url = this.router?.url ?? '';
    const match = url.match(/\/app\/projects\/([^/?#]+)/);
    if (match && match[1] && match[1] !== 'new') {
      return match[1];
    }
    return null;
  }

  /**
   * Ejecuta la navegación contextual hacia áreas o abre la modal si no hay proyecto activo.
   * Con cambios sin guardar pregunta al pulsar el menú, no después de elegir el proyecto.
   */
  handleAreasNavigation(action: ProjectAreasAction): void {
    if (!this.unsavedChanges?.dirty()) return this.goToAreas(action);
    void this.unsavedChanges.confirm().then((leave) => leave && this.goToAreas(action));
  }

  private goToAreas(action: ProjectAreasAction): void {
    const activeId = this.getActiveProjectId();

    if (activeId) {
      this.unsavedChanges?.discard();
      if (action === 'create-area') {
        this.router?.navigate(['/app/projects', activeId, 'areas'], {
          queryParams: { action: 'new-area' },
        });
      } else {
        this.router?.navigate(['/app/projects', activeId, 'areas']);
      }
    } else {
      this.openPicker(action);
    }
  }

  openPicker(action: ProjectAreasAction): void {
    this.pickerTargetAction.set(action);
    this.isPickerOpen.set(true);
  }

  closePicker(): void {
    this.isPickerOpen.set(false);
  }

  selectProject(projectId: string): void {
    const action = this.pickerTargetAction();
    this.closePicker();
    // Hasta aquí el formulario seguía protegido, por si se cerraba la modal sin elegir.
    this.unsavedChanges?.discard();

    if (action === 'create-area') {
      this.router?.navigate(['/app/projects', projectId, 'areas'], {
        queryParams: { action: 'new-area' },
      });
    } else {
      this.router?.navigate(['/app/projects', projectId, 'areas']);
    }
  }
}
