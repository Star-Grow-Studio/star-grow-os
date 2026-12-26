import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { finalize } from 'rxjs';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IconComponent } from '@shared/components/icon/icon.component';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';
import { ProjectsService } from '../../services/projects.service';
import { AreasService } from '../../services/areas.service';
import type { ProjectItem } from '../../models/project.model';
import type { AreaDependencyCheck, AreaItem } from '../../models/area.model';
import {
  AreaFormDrawerComponent,
  type AreaFormMode,
  type AreaFormPayload,
} from '../../components/area-form-drawer/area-form-drawer.component';
import { AreaDeleteModalComponent } from '../../components/area-delete-modal/area-delete-modal.component';
import { ProjectPhotosDrawerComponent } from '../../components/project-photos-drawer/project-photos-drawer.component';
import { ProjectPhotosService } from '../../services/project-photos.service';
import type { CreateProjectPhotoDto } from '../../models/project.model';
import type { AppError } from '@shared/models/app-error.model';
import { ButtonComponent } from '@shared/components/button/button.component';

@Component({
  selector: 'sg-project-areas',
  standalone: true,
  imports: [SkeletonComponent, ButtonComponent, 
    CommonModule,
    FormsModule,
    RouterLink,
    IconComponent,
    AreaFormDrawerComponent,
    AreaDeleteModalComponent,
    ProjectPhotosDrawerComponent,
  ],
  templateUrl: './project-areas.page.html',
  styleUrl: './project-areas.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectAreasPage {
  private readonly route = inject(ActivatedRoute);
  private readonly projectsService = inject(ProjectsService);
  private readonly areasService = inject(AreasService);

  private readonly photosService = inject(ProjectPhotosService);

  readonly projectId = signal<string>('');
  readonly loadState = signal<'loading' | 'ready' | 'error'>('loading');
  /** Mientras no se sepa si el proyecto existe, no se dice que no se encontró. */
  protected readonly projectLoading = signal(true);
  /** Área desde la que se están subiendo fotos (`null` = panel cerrado). */
  readonly photoAreaId = signal<string | null>(null);
  readonly project = computed<ProjectItem | undefined>(() =>
    this.projectsService.getProjectById(this.projectId()),
  );

  /** El permiso de edición lo informa el detalle, no el listado. */
  readonly canManage = computed(() => {
    const current = this.projectsService.current();
    return current?.id !== this.projectId() || current.canManage !== false;
  });

  readonly searchQuery = signal('');
  readonly expandedAreaIds = signal<Set<string>>(new Set());
  readonly toastMessage = signal<string | null>(null);

  // Drawer state
  readonly isDrawerOpen = signal(false);
  readonly drawerMode = signal<AreaFormMode>('create_area');
  readonly drawerParentId = signal<string | null>(null);
  readonly drawerParentName = signal<string | undefined>(undefined);
  readonly drawerEditId = signal<string | null>(null);
  readonly drawerInitialData = signal<{ name: string; description?: string } | undefined>(undefined);

  // Delete modal state
  readonly isDeleteModalOpen = signal(false);
  readonly deleteTargetId = signal<string | null>(null);
  readonly deleteTargetName = signal('');
  readonly deleteTargetIsSubarea = signal(false);
  readonly deleteDependencyCheck = signal<AreaDependencyCheck>({
    canDelete: true,
    subareasCount: 0,
    assignmentsCount: 0,
    tasksCount: 0,
  });

  // KPIs
  readonly kpis = computed(() => this.areasService.getSummaryKPIs(this.projectId()));

  // Hierarchical Areas
  readonly allHierarchy = computed(() =>
    this.areasService.getHierarchyByProject(this.projectId()),
  );

  // Filtered Hierarchy based on search query
  readonly filteredHierarchy = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const hierarchy = this.allHierarchy();

    if (!query) {
      return hierarchy;
    }

    return hierarchy
      .map((parent) => {
        const parentMatches = parent.name.toLowerCase().includes(query) ||
          (parent.description && parent.description.toLowerCase().includes(query));

        const matchedSubareas = parent.subareas.filter(
          (sub) =>
            sub.name.toLowerCase().includes(query) ||
            (sub.description && sub.description.toLowerCase().includes(query)),
        );

        if (parentMatches) {
          return parent;
        }

        if (matchedSubareas.length > 0) {
          return {
            ...parent,
            subareas: matchedSubareas,
          };
        }

        return null;
      })
      .filter((item): item is AreaItem => item !== null);
  });

  readonly isAllExpanded = computed(() => {
    const parents = this.allHierarchy();
    if (parents.length === 0) return false;
    const expanded = this.expandedAreaIds();
    return parents.every((p) => expanded.has(p.id));
  });

  constructor() {
    this.route.paramMap.subscribe((params) => {
      const id = params.get('id') || '';
      this.projectId.set(id);
      // Garantiza el proyecto aunque se entre directo a la URL; el interceptor avisa si falla.
      if (!id) return this.projectLoading.set(false);
      this.projectLoading.set(true);
      this.projectsService
        .loadProject(id)
        .pipe(finalize(() => this.projectLoading.set(false)))
        .subscribe({ error: () => undefined });
      if (id) this.loadAreas();
    });

    this.route.queryParamMap.subscribe((qp) => {
      if (qp.get('action') === 'new-area') {
        setTimeout(() => this.openCreateArea(), 50);
      }
    });
  }

  protected loadAreas(): void {
    this.loadState.set('loading');
    this.areasService.load(this.projectId()).subscribe({
      next: () => {
        this.loadState.set('ready');
        // Todo expandido para ver las subáreas de entrada.
        this.expandAll();
      },
      error: () => this.loadState.set('error'),
    });
  }

  // --- Photos ---

  protected onPhotosSaved(photos: readonly CreateProjectPhotoDto[]): void {
    const projectId = this.projectId();
    this.photoAreaId.set(null);
    if (!photos.length) return;
    this.showToast(photos.length === 1 ? 'Subiendo fotografía…' : `Subiendo ${photos.length} fotografías…`);
    this.photosService.upload(projectId, photos).subscribe(({ uploaded, failed }) => {
      this.showToast(
        failed.length
          ? `No se pudo subir ${failed[0].fileName}: ${failed[0].message}`
          : `${uploaded.length} fotografía(s) subida(s).`,
      );
      // Actualiza los conteos por área.
      this.areasService.load(projectId).subscribe({ error: () => undefined });
    });
  }

  // --- Accordion actions ---

  protected toggleArea(areaId: string): void {
    this.expandedAreaIds.update((current) => {
      const next = new Set(current);
      if (next.has(areaId)) {
        next.delete(areaId);
      } else {
        next.add(areaId);
      }
      return next;
    });
  }

  protected isAreaExpanded(areaId: string): boolean {
    // If there is an active search, keep matching parents expanded
    if (this.searchQuery().trim().length > 0) {
      return true;
    }
    return this.expandedAreaIds().has(areaId);
  }

  protected expandAll(): void {
    const allIds = new Set(this.allHierarchy().map((a) => a.id));
    this.expandedAreaIds.set(allIds);
  }

  protected collapseAll(): void {
    this.expandedAreaIds.set(new Set());
  }

  protected clearSearch(): void {
    this.searchQuery.set('');
  }

  // --- Create/Edit Drawer actions ---

  protected openCreateArea(): void {
    this.drawerMode.set('create_area');
    this.drawerParentId.set(null);
    this.drawerParentName.set(undefined);
    this.drawerEditId.set(null);
    this.drawerInitialData.set(undefined);
    this.isDrawerOpen.set(true);
  }

  protected openCreateSubarea(parentArea: AreaItem): void {
    this.drawerMode.set('create_subarea');
    this.drawerParentId.set(parentArea.id);
    this.drawerParentName.set(parentArea.name);
    this.drawerEditId.set(null);
    this.drawerInitialData.set(undefined);
    this.isDrawerOpen.set(true);
  }

  protected openEditArea(area: AreaItem): void {
    this.drawerMode.set('edit_area');
    this.drawerParentId.set(null);
    this.drawerParentName.set(undefined);
    this.drawerEditId.set(area.id);
    this.drawerInitialData.set({
      name: area.name,
      description: area.description || '',
    });
    this.isDrawerOpen.set(true);
  }

  protected openEditSubarea(subarea: AreaItem, parentName: string): void {
    this.drawerMode.set('edit_subarea');
    this.drawerParentId.set(subarea.parentId || null);
    this.drawerParentName.set(parentName);
    this.drawerEditId.set(subarea.id);
    this.drawerInitialData.set({
      name: subarea.name,
      description: subarea.description || '',
    });
    this.isDrawerOpen.set(true);
  }

  protected closeDrawer(): void {
    this.isDrawerOpen.set(false);
  }

  protected handleFormSubmit(payload: AreaFormPayload): void {
    const editId = this.drawerEditId();
    const mode = this.drawerMode();

    const projectId = this.projectId();
    const parentId = this.drawerParentId();
    const request = editId
      ? this.areasService.updateArea(projectId, editId, payload)
      : this.areasService.createArea({ projectId, parentId, ...payload });
    const kind = mode.endsWith('subarea') ? 'Subárea' : 'Área';

    request.subscribe({
      next: () => {
        // Expande el padre para que la subárea nueva quede visible.
        if (!editId && parentId) this.expandedAreaIds.update((s) => new Set(s).add(parentId));
        this.showToast(`${kind} «${payload.name}» ${editId ? 'actualizada' : 'creada'} exitosamente.`);
        this.closeDrawer();
      },
      // El panel queda abierto para no perder lo escrito.
      error: (error: AppError) => this.showToast(error.userMessage),
    });
  }

  // --- Delete Modal actions ---

  protected openDeleteModal(area: AreaItem, isSubarea: boolean): void {
    const check = this.areasService.checkDependencies(area.id);

    this.deleteTargetId.set(area.id);
    this.deleteTargetName.set(area.name);
    this.deleteTargetIsSubarea.set(isSubarea);
    this.deleteDependencyCheck.set(check);
    this.isDeleteModalOpen.set(true);
  }

  protected closeDeleteModal(): void {
    this.isDeleteModalOpen.set(false);
    this.deleteTargetId.set(null);
  }

  protected handleConfirmDelete(): void {
    const id = this.deleteTargetId();
    const name = this.deleteTargetName();
    if (!id) return;

    this.areasService.deleteArea(this.projectId(), id).subscribe({
      next: () => this.showToast(`«${name}» eliminada correctamente.`),
      error: (error: AppError) => this.showToast(error.userMessage),
    });

    this.closeDeleteModal();
  }

  private showToast(msg: string): void {
    this.toastMessage.set(msg);
    setTimeout(() => {
      this.toastMessage.set(null);
    }, 3500);
  }
}
