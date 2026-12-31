import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  viewChild,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { catchError, concatMap, distinctUntilChanged, from, map, of, switchMap, tap, toArray, type Observable } from 'rxjs';

import { ConfirmDialogComponent } from '@shared/components/confirm-dialog/confirm-dialog.component';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';
import { DropdownComponent, DropdownTriggerDirective } from '@shared/components/dropdown/dropdown.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import type { AppError } from '@shared/models/app-error.model';
import {
  groupPhotos,
  ProjectPhotoGalleryComponent,
} from '../../components/project-photo-gallery/project-photo-gallery.component';
import { PhotoMoveModalComponent } from '../../components/photo-move-modal/photo-move-modal.component';
import { ProjectLocationModalComponent } from '../../components/project-location-modal/project-location-modal.component';
import { AreasService } from '../../services/areas.service';
import { PermissionService } from '@core/permissions/services/permission.service';
import { ProjectPermissionsService } from '../../services/project-permissions.service';
import { ProjectPhotosService } from '../../services/project-photos.service';
import { ProjectWorkService } from '../../services/project-work.service';
import { ProjectsService } from '../../services/projects.service';
import { projectErrorMessage, projectFileErrorMessage } from '../../utils/project-errors.util';
import type {
  CreateProjectPhotoDto,
  CreateProjectTaskDto,
  ProjectItem,
  ProjectPhoto,
  ProjectStatus,
  ProjectTask,
  ProjectTaskStatus,
  SaveProjectTeamMemberDto,
} from '../../models/project.model';
import { PROJECT_STATUS_LABELS } from '../../models/project.model';
import { ProjectArchiveModalComponent } from '../../components/project-archive-modal/project-archive-modal.component';
import {
  ProjectEditDrawerComponent,
  type ProjectEditPayload,
} from '../../components/project-edit-drawer/project-edit-drawer.component';
import { ProjectOverviewCardComponent } from '../../components/project-overview-card/project-overview-card.component';
import { ProjectTasksDrawerComponent } from '../../components/project-tasks-drawer/project-tasks-drawer.component';
import { ProjectPhotosDrawerComponent } from '../../components/project-photos-drawer/project-photos-drawer.component';
import { ProjectRolesDrawerComponent } from '../../components/project-roles-drawer/project-roles-drawer.component';
import { ProjectTeamDrawerComponent } from '../../components/project-team-drawer/project-team-drawer.component';

const DEFAULT_VISIBLE_TASKS = 5;

type PendingDelete =
  | { readonly kind: 'photo'; readonly photo: ProjectPhoto }
  | { readonly kind: 'task'; readonly task: ProjectTask };

@Component({
  selector: 'sg-project-detail-page',
  standalone: true,
  imports: [SkeletonComponent, CommonModule,
    RouterLink,
    IconComponent,
    DropdownComponent,
    DropdownTriggerDirective,
    ConfirmDialogComponent,
    ProjectEditDrawerComponent,
    ProjectOverviewCardComponent,
    ProjectTasksDrawerComponent,
    ProjectPhotosDrawerComponent,
    ProjectPhotoGalleryComponent,
    PhotoMoveModalComponent,
    ProjectLocationModalComponent,
    ProjectRolesDrawerComponent,
    ProjectTeamDrawerComponent,
    ProjectArchiveModalComponent,
  ],
  templateUrl: './project-detail.page.html',
  styleUrl: './project-detail.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectDetailPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly projectsService = inject(ProjectsService);
  private readonly photosService = inject(ProjectPhotosService);
  private readonly areasService = inject(AreasService);
  private readonly work = inject(ProjectWorkService);
  private readonly routeParams = toSignal(this.route.paramMap);
  private readonly queryParams = toSignal(this.route.queryParamMap);

  protected readonly projectId = computed(() => this.routeParams()?.get('id') ?? '');

  /** Estado de la carga del proyecto de la ruta. */
  protected readonly loadState = signal<'loading' | 'ready' | 'not-found' | 'error'>('loading');

  // Proyecto de la ruta. Ignora el que quedó cargado de una visita anterior.
  protected readonly project = computed<ProjectItem | null>(() => {
    const current = this.projectsService.current();
    return current?.id === this.projectId() ? current : null;
  });

  protected readonly permissions = inject(ProjectPermissionsService);
  protected readonly canAssign = inject(PermissionService).hasBackendPermission('assignments:create');
  protected readonly canEdit = computed(() => this.permissions.can(this.project(), 'projects:update'));
  protected readonly canManageTeam = computed(() => this.permissions.can(this.project(), 'projects:manage-team'));
  protected readonly canAddTasks = computed(() => this.permissions.can(this.project(), 'projects:add-tasks'));
  protected readonly canEditTasks = computed(() => this.permissions.can(this.project(), 'projects:edit-tasks'));
  protected readonly canArchive = computed(() => this.permissions.can(this.project(), 'projects:archive'));

  protected readonly isLocationModalOpen = signal(false);

  // Edición
  protected readonly isSavingEdit = signal(false);
  protected readonly editError = signal<string | null>(null);

  // Archivado
  protected readonly isArchiveModalOpen = signal(false);
  protected readonly isArchiving = signal(false);

  /** `?edit=1` (desde el menú del listado) abre el drawer en cuanto el proyecto carga. */
  private editRequested = this.route.snapshot.queryParamMap.has('edit');

  constructor() {
    this.route.paramMap
      .pipe(
        map((params) => params.get('id') ?? ''),
        distinctUntilChanged(),
        tap(() => this.loadState.set('loading')),
        switchMap((id) =>
          this.projectsService.loadProject(id).pipe(
            // Las fotos se piden aparte: si fallan, el proyecto se muestra igual.
            tap(() => this.loadPhotos(id)),
            map(() => 'ready' as const),
            // El interceptor ya notificó; aquí solo se decide qué pantalla mostrar.
            catchError((error: { kind?: string }) =>
              of(error.kind === 'not-found' ? ('not-found' as const) : ('error' as const)),
            ),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((state) => this.loadState.set(state));

    effect(() => {
      if (this.project() && this.canEdit() && untracked(() => this.editRequested) && this.queryParams()?.has('edit')) {
        this.editRequested = false;
        this.isEditDrawerOpen.set(true);
      }
    });
  }

  protected retryLoad(): void {
    this.loadState.set('loading');
    this.projectsService
      .loadProject(this.projectId())
      .pipe(
        tap(() => this.loadPhotos(this.projectId())),
        map(() => 'ready' as const),
        catchError((error: { kind?: string }) =>
          of(error.kind === 'not-found' ? ('not-found' as const) : ('error' as const)),
        ),
      )
      .subscribe((state) => this.loadState.set(state));
  }

  // Drawers & Modals
  protected readonly isEditDrawerOpen = signal(false);
  protected readonly isTasksDrawerOpen = signal(false);
  /** Actividad abierta para editar; `null` = se crean nuevas. */
  protected readonly editingTask = signal<ProjectTask | null>(null);
  /** Guardado de actividades o equipo en curso, y por qué falló el último. */
  protected readonly isSavingWork = signal(false);
  protected readonly workError = signal<string | null>(null);
  protected readonly isPhotosDrawerOpen = signal(false);

  // Galería. `?area=<id>` (desde la pantalla de áreas) lleva a su bloque.
  protected readonly targetAreaId = this.route.snapshot.queryParamMap.get('area');
  private readonly gallery = viewChild(ProjectPhotoGalleryComponent);
  protected readonly uploadAreaId = signal<string | null>(null);
  protected readonly droppedFiles = signal<readonly File[]>([]);
  protected readonly movingPhotos = signal<readonly ProjectPhoto[]>([]);
  protected readonly isMoving = signal(false);
  protected readonly areas = computed(() => this.areasService.getHierarchyByProject(this.projectId()));
  protected readonly uploadProgress = computed(() => this.photosService.progressOf(this.projectId()));

  private readonly photos = computed(() => {
    const labels = this.areaLabels();
    return (this.project()?.photos ?? []).map((p) => this.withAreaLabel(p, labels));
  });
  protected readonly photoGroups = computed(() => groupPhotos(this.areas(), this.photos()));
  /** Orden de la galería, para pasar de foto en el visor. */
  private readonly orderedPhotos = computed(() =>
    this.photoGroups().flatMap((g) => [...g.photos, ...g.subgroups.flatMap((s) => s.photos)]),
  );
  protected readonly selectedIndex = computed(() =>
    this.orderedPhotos().findIndex((p) => p.id === this.selectedPhoto()?.id),
  );
  protected readonly photoCount = computed(() => this.orderedPhotos().length);
  protected readonly isTeamDrawerOpen = signal(false);
  protected readonly isRolesDrawerOpen = signal(false);
  protected readonly selectedPhoto = signal<ProjectPhoto | null>(null);
  protected readonly pendingDelete = signal<PendingDelete | null>(null);
  protected readonly isDeleting = signal(false);
  protected readonly showAllTasks = signal(false);
  protected readonly editToastMessage = signal<string | null>(null);

  private toastTimer: ReturnType<typeof setTimeout> | null = null;

  protected readonly visibleTasks = computed<readonly ProjectTask[]>(() => {
    const tasks = this.project()?.tasks ?? [];
    if (this.showAllTasks() || tasks.length <= DEFAULT_VISIBLE_TASKS) {
      return tasks;
    }
    return tasks.slice(0, DEFAULT_VISIBLE_TASKS);
  });

  protected readonly hasHiddenTasks = computed<boolean>(() => {
    const tasks = this.project()?.tasks ?? [];
    return tasks.length > DEFAULT_VISIBLE_TASKS;
  });

  @HostListener('document:keydown.escape')
  protected onEscapeKey(): void {
    // Con una confirmación abierta, Esc la cancela a ella (lo maneja el diálogo), no al visor.
    if (this.pendingDelete()) return;
    if (this.selectedPhoto()) {
      this.closePhotoLightbox();
    }
  }

  protected onLocationSaved(): void {
    this.isLocationModalOpen.set(false);
    this.showToast('Ubicación del proyecto guardada');
  }

  protected openEditDrawer(): void {
    this.isEditDrawerOpen.set(true);
  }

  protected closeEditDrawer(): void {
    this.isEditDrawerOpen.set(false);
    this.editError.set(null);
  }

  protected onSaveProjectEdits(payload: ProjectEditPayload): void {
    if (this.isSavingEdit()) return;

    this.isSavingEdit.set(true);
    this.editError.set(null);
    this.projectsService
      .update(this.projectId(), {
        ...payload,
        // Vacío = quitar la descripción / el correo.
        description: payload.description || null,
        ownerEmail: payload.ownerEmail || null,
      })
      .subscribe({
        next: () => {
          this.isSavingEdit.set(false);
          this.closeEditDrawer();
          this.showToast('Proyecto actualizado con éxito');
        },
        error: (error) => {
          this.isSavingEdit.set(false);
          this.editError.set(projectErrorMessage(error));
        },
      });
  }

  // --- Archivar ---

  protected openArchiveModal(): void {
    this.isArchiveModalOpen.set(true);
  }

  protected closeArchiveModal(): void {
    this.isArchiveModalOpen.set(false);
  }

  protected confirmArchive(): void {
    if (this.isArchiving()) return;

    this.isArchiving.set(true);
    this.projectsService.archive(this.projectId()).subscribe({
      next: () => {
        this.isArchiving.set(false);
        this.isArchiveModalOpen.set(false);
        void this.router.navigate(['/app/projects']);
      },
      // El interceptor ya avisó del error; el modal queda abierto para reintentar.
      error: () => this.isArchiving.set(false),
    });
  }

  // --- Tasks Drawer & Inline Task Actions ---

  protected onCreateTask(): void {
    this.editingTask.set(null);
    this.workError.set(null);
    this.isTasksDrawerOpen.set(true);
  }

  protected onEditTask(task: ProjectTask): void {
    this.editingTask.set(task);
    this.workError.set(null);
    this.isTasksDrawerOpen.set(true);
  }

  protected closeTasksDrawer(): void {
    this.isTasksDrawerOpen.set(false);
  }

  protected onTasksSaved(tasks: readonly CreateProjectTaskDto[]): void {
    this.saveWork(this.work.createTasks(this.projectId(), tasks), () => {
      this.closeTasksDrawer();
      this.showToast(
        tasks.length === 1 ? `Actividad «${tasks[0].name}» agregada al proyecto` : `${tasks.length} actividades agregadas al proyecto`,
      );
    });
  }

  protected onTaskEdited({ id, task }: { readonly id: string; readonly task: CreateProjectTaskDto }): void {
    this.saveWork(this.work.updateTask(this.projectId(), id, task), () => {
      this.closeTasksDrawer();
      this.showToast(`Actividad «${task.name}» actualizada`);
    });
  }

  /** Un guardado a la vez; el formulario sigue abierto hasta que el servidor confirma. */
  private saveWork(request: Observable<unknown>, done: () => void): void {
    if (this.isSavingWork()) return;
    this.isSavingWork.set(true);
    this.workError.set(null);
    request.subscribe({
      next: () => {
        this.isSavingWork.set(false);
        this.projectsService.refreshCurrent(this.projectId());
        done();
      },
      error: (error: AppError) => {
        this.isSavingWork.set(false);
        this.workError.set(projectErrorMessage(error));
      },
    });
  }

  // --- Eliminaciones (acciones críticas: siempre piden confirmación) ---

  /** Pide confirmar antes de borrar una actividad; el borrado real ocurre en `confirmDelete`. */
  protected removeTask(task: ProjectTask, event: Event): void {
    event.stopPropagation();
    this.pendingDelete.set({ kind: 'task', task });
  }

  protected cancelDelete(): void {
    if (!this.isDeleting()) this.pendingDelete.set(null);
  }

  protected confirmDelete(): void {
    const pending = this.pendingDelete();
    if (!pending || this.isDeleting()) return;

    if (pending.kind === 'task') {
      const { id, name } = pending.task;
      this.isDeleting.set(true);
      this.work.removeTask(this.projectId(), id).subscribe({
        next: () => {
          this.isDeleting.set(false);
          this.pendingDelete.set(null);
          this.projectsService.refreshCurrent(this.projectId());
          this.showToast(`Actividad «${name}» eliminada`);
        },
        error: (error) => {
          this.isDeleting.set(false);
          this.pendingDelete.set(null);
          this.showToast(`No se pudo eliminar «${name}»: ${projectErrorMessage(error)}`);
        },
      });
      return;
    }

    const { photo } = pending;
    this.isDeleting.set(true);
    this.photosService.remove(this.projectId(), photo.id).subscribe({
      next: () => {
        this.isDeleting.set(false);
        this.pendingDelete.set(null);
        if (this.selectedPhoto()?.id === photo.id) this.selectedPhoto.set(null);
        this.showToast(`Fotografía ${photo.code} eliminada`);
      },
      error: (error) => {
        // Se cierra la confirmación y se explica el motivo; la foto sigue en su sitio.
        this.isDeleting.set(false);
        this.pendingDelete.set(null);
        this.showToast(`No se pudo eliminar ${photo.code}: ${projectFileErrorMessage(error)}`);
      },
    });
  }

  /** Textos del diálogo según lo que se vaya a eliminar. */
  protected readonly deleteCopy = computed(() => {
    const pending = this.pendingDelete();
    if (!pending) return null;
    return pending.kind === 'photo'
      ? {
          title: '¿Eliminar esta fotografía?',
          subject: `${pending.photo.code} · ${pending.photo.area}`,
          message:
            'se borrará de forma definitiva del servidor y no se podrá recuperar. La eliminación queda registrada en la auditoría.',
          confirmLabel: 'Eliminar fotografía',
          busyLabel: 'Eliminando…',
        }
      : {
          title: '¿Eliminar esta actividad?',
          subject: `«${pending.task.name}»`,
          message: 'se quitará del proyecto. Si el avance es automático, se recalcula sin ella.',
          confirmLabel: 'Eliminar actividad',
          busyLabel: 'Eliminando…',
        };
  });

  protected toggleShowAllTasks(): void {
    this.showAllTasks.update((curr) => !curr);
  }

  // --- Photos Drawer & Lightbox Actions ---

  protected onMovePhotos(areaId: string | null): void {
    const projectId = this.projectId();
    const photos = this.movingPhotos().filter((p) => (p.areaId ?? null) !== areaId);
    const destination = this.areaLabels().get(areaId ?? '') ?? 'Fotos generales';
    this.isMoving.set(true);

    from(photos)
      .pipe(
        // Una a una: si alguna falla, las demás se mueven igual y se informa.
        concatMap((photo) =>
          this.photosService.move(projectId, photo.id, areaId).pipe(
            map(() => null),
            catchError((error: AppError) => of(projectFileErrorMessage(error))),
          ),
        ),
        toArray(),
      )
      .subscribe((results) => {
        const errors = results.filter((r): r is string => r !== null);
        const moved = results.length - errors.length;
        this.isMoving.set(false);
        this.movingPhotos.set([]);
        this.gallery()?.clearSelection();
        this.showToast(
          errors.length
            ? `No se pudieron mover ${errors.length} de ${results.length}: ${errors[0]}`
            : `${moved === 1 ? '1 foto movida' : `${moved} fotos movidas`} a ${destination}`,
        );
      });
  }

  protected stepPhoto(offset: number): void {
    const next = this.orderedPhotos()[this.selectedIndex() + offset];
    if (next) this.selectedPhoto.set(next);
  }

  protected moveFromLightbox(photo: ProjectPhoto): void {
    this.closePhotoLightbox();
    this.movingPhotos.set([photo]);
  }

  @HostListener('document:keydown.arrowleft')
  protected onArrowLeft(): void {
    if (this.selectedPhoto() && !this.pendingDelete()) this.stepPhoto(-1);
  }

  @HostListener('document:keydown.arrowright')
  protected onArrowRight(): void {
    if (this.selectedPhoto() && !this.pendingDelete()) this.stepPhoto(1);
  }

  protected dismissUploadProgress(): void {
    this.photosService.dismissProgress(this.projectId());
  }

  private areaLabels(): ReadonlyMap<string, string> {
    return new Map(this.areasService.optionsOf(this.projectId()).map((o) => [o.value, o.label]));
  }

  /** Nombre vigente del área: un renombre se refleja solo. */
  private withAreaLabel(photo: ProjectPhoto, labels: ReadonlyMap<string, string>): ProjectPhoto {
    const label = photo.areaId ? labels.get(photo.areaId) : undefined;
    return label ? { ...photo, area: label } : photo;
  }

  protected onUploadPhotos(areaId: string | null = null, files: readonly File[] = []): void {
    this.uploadAreaId.set(areaId);
    this.droppedFiles.set(files);
    this.isPhotosDrawerOpen.set(true);
  }

  protected closePhotosDrawer(): void {
    this.isPhotosDrawerOpen.set(false);
  }

  protected onPhotosSaved(photos: readonly CreateProjectPhotoDto[]): void {
    const id = this.projectId();
    this.closePhotosDrawer();
    if (photos.length === 0) return;
    this.showToast(photos.length === 1 ? 'Subiendo fotografía…' : `Subiendo ${photos.length} fotografías…`);

    this.photosService.upload(id, photos).subscribe(({ uploaded, failed }) => {
      if (uploaded.length > 0) {
        // El servidor ya anotó la subida en la actividad.
        this.work.load(id).subscribe({ error: () => undefined });
      }
      const first = failed[0];
      if (first) {
        const extra = failed.length > 1 ? ` (y ${failed.length - 1} más)` : '';
        this.showToast(`No se pudo subir «${first.fileName}»${extra}: ${first.message}`);
      } else if (uploaded.length === 1) {
        this.showToast(`Fotografía ${uploaded[0].code} subida al proyecto`);
      } else {
        this.showToast(`${uploaded.length} fotografías subidas al proyecto`);
      }
    });
  }

  private loadPhotos(projectId: string): void {
    this.areasService.load(projectId).subscribe({ error: () => undefined });
    this.photosService.load(projectId).subscribe({
      error: (error) => this.showToast(`No se pudieron cargar las fotografías: ${projectFileErrorMessage(error)}`),
    });
  }

  protected openPhotoLightbox(photo: ProjectPhoto): void {
    this.selectedPhoto.set(photo);
  }

  protected closePhotoLightbox(): void {
    this.selectedPhoto.set(null);
  }

  protected removePhoto(photo: ProjectPhoto, event?: Event): void {
    event?.stopPropagation();
    this.pendingDelete.set({ kind: 'photo', photo });
  }

  // --- Team Drawer Actions ---

  protected onAssignTeam(): void {
    this.workError.set(null);
    this.isTeamDrawerOpen.set(true);
  }

  protected closeTeamDrawer(): void {
    this.isTeamDrawerOpen.set(false);
  }

  protected onTeamSaved(members: readonly SaveProjectTeamMemberDto[]): void {
    this.saveWork(this.work.saveTeam(this.projectId(), members), () => {
      this.closeTeamDrawer();
      this.showToast(
        members.length === 1
          ? `${members[0].name} asignado al equipo del proyecto`
          : members.length
            ? `Equipo actualizado con ${members.length} integrantes`
            : 'Se actualizó el equipo de trabajo del proyecto',
      );
    });
  }

  private showToast(msg: string): void {
    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
    }
    this.editToastMessage.set(msg);
    this.toastTimer = setTimeout(() => {
      this.editToastMessage.set(null);
      this.toastTimer = null;
    }, 3500);
  }

  protected getStatusLabel(status: ProjectStatus): string {
    return PROJECT_STATUS_LABELS[status];
  }

  protected getStatusClass(status: ProjectStatus): string {
    switch (status) {
      case 'in_progress':
        return 'status-badge--in-progress';
      case 'completed':
        return 'status-badge--completed';
      case 'not_started':
        return 'status-badge--not-started';
      case 'cancelled':
        return 'status-badge--cancelled';
    }
  }

  protected getTaskStatusLabel(status: ProjectTaskStatus): string {
    switch (status) {
      case 'in_progress':
        return 'En curso';
      case 'completed':
        return 'Completado';
      case 'pending':
        return 'Pendiente';
    }
  }

  protected getTaskStatusClass(status: ProjectTaskStatus): string {
    switch (status) {
      case 'in_progress':
        return 'task-badge--in-progress';
      case 'completed':
        return 'task-badge--completed';
      case 'pending':
        return 'task-badge--pending';
    }
  }
}
