import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';

import { IconComponent } from '@shared/components/icon/icon.component';
import { ProjectsService } from '../../services/projects.service';
import {
  applyAddProjectPhotos,
  applyAddProjectTasks,
  applyDeleteProjectPhoto,
  applyDeleteProjectTask,
  applySaveProjectTeam,
  applyUpdateProjectTaskStatus,
} from '../../utils/project-mutations.util';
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
import {
  ProjectEditDrawerComponent,
  type ProjectEditPayload,
} from '../../components/project-edit-drawer/project-edit-drawer.component';
import { ProjectOverviewCardComponent } from '../../components/project-overview-card/project-overview-card.component';
import { ProjectTasksDrawerComponent } from '../../components/project-tasks-drawer/project-tasks-drawer.component';
import { ProjectPhotosDrawerComponent } from '../../components/project-photos-drawer/project-photos-drawer.component';
import { ProjectTeamDrawerComponent } from '../../components/project-team-drawer/project-team-drawer.component';

const DEFAULT_VISIBLE_TASKS = 5;

@Component({
  selector: 'sg-project-detail-page',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    IconComponent,
    ProjectEditDrawerComponent,
    ProjectOverviewCardComponent,
    ProjectTasksDrawerComponent,
    ProjectPhotosDrawerComponent,
    ProjectTeamDrawerComponent,
  ],
  templateUrl: './project-detail.page.html',
  styleUrl: './project-detail.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectDetailPage {
  private readonly route = inject(ActivatedRoute);
  private readonly projectsService = inject(ProjectsService);
  private readonly routeParams = toSignal(this.route.paramMap);

  // Active project based on reactive route parameter :id
  protected readonly project = computed<ProjectItem>(() => {
    const id = this.routeParams()?.get('id') || 'p-1';
    const found = this.projectsService.getProjectById(id);
    if (found) return found;

    return this.projectsService.projects()[0];
  });

  // Drawers & Modals
  protected readonly isEditDrawerOpen = signal(false);
  protected readonly isTasksDrawerOpen = signal(false);
  protected readonly isPhotosDrawerOpen = signal(false);
  protected readonly isTeamDrawerOpen = signal(false);
  protected readonly selectedPhoto = signal<ProjectPhoto | null>(null);
  protected readonly showAllTasks = signal(false);
  protected readonly editToastMessage = signal<string | null>(null);

  private toastTimer: ReturnType<typeof setTimeout> | null = null;

  protected readonly visibleTasks = computed<readonly ProjectTask[]>(() => {
    const tasks = this.project().tasks ?? [];
    if (this.showAllTasks() || tasks.length <= DEFAULT_VISIBLE_TASKS) {
      return tasks;
    }
    return tasks.slice(0, DEFAULT_VISIBLE_TASKS);
  });

  protected readonly hasHiddenTasks = computed<boolean>(() => {
    const tasks = this.project().tasks ?? [];
    return tasks.length > DEFAULT_VISIBLE_TASKS;
  });

  @HostListener('document:keydown.escape')
  protected onEscapeKey(): void {
    if (this.selectedPhoto()) {
      this.closePhotoLightbox();
    }
  }

  protected openEditDrawer(): void {
    this.isEditDrawerOpen.set(true);
  }

  protected closeEditDrawer(): void {
    this.isEditDrawerOpen.set(false);
  }

  protected onSaveProjectEdits(payload: ProjectEditPayload): void {
    const p = this.project();
    this.projectsService.updateProject(p.id, {
      owner: payload.owner,
      startDate: payload.startDate,
      endDate: payload.endDate,
      status: payload.status,
      description: payload.description.trim(),
    });

    this.closeEditDrawer();
    this.showToast('Proyecto actualizado con éxito');
  }

  // --- Tasks Drawer & Inline Task Actions ---

  protected onCreateTask(): void {
    this.isTasksDrawerOpen.set(true);
  }

  protected closeTasksDrawer(): void {
    this.isTasksDrawerOpen.set(false);
  }

  protected onTasksSaved(tasks: readonly CreateProjectTaskDto[]): void {
    const p = this.project();
    let createdCount = 0;
    let firstTaskName = '';

    this.projectsService.mutateProject(p.id, (current) => {
      const result = applyAddProjectTasks(current, tasks);
      createdCount = result.created.length;
      firstTaskName = result.created[0]?.name ?? '';
      return result.project;
    });

    this.closeTasksDrawer();

    if (createdCount === 1) {
      this.showToast(`Tarea «${firstTaskName}» agregada al proyecto`);
    } else if (createdCount > 1) {
      this.showToast(`${createdCount} tareas agregadas al proyecto`);
    }
  }

  protected toggleTaskComplete(task: ProjectTask, event: Event): void {
    event.stopPropagation();
    const nextStatus: ProjectTaskStatus =
      task.status === 'completed' ? 'pending' : 'completed';
    this.projectsService.mutateProject(this.project().id, (current) =>
      applyUpdateProjectTaskStatus(current, task.id, nextStatus),
    );
  }

  protected cycleTaskStatus(task: ProjectTask, event: Event): void {
    event.stopPropagation();
    const order: Record<ProjectTaskStatus, ProjectTaskStatus> = {
      pending: 'in_progress',
      in_progress: 'completed',
      completed: 'pending',
    };
    this.projectsService.mutateProject(this.project().id, (current) =>
      applyUpdateProjectTaskStatus(current, task.id, order[task.status]),
    );
  }

  protected removeTask(task: ProjectTask, event: Event): void {
    event.stopPropagation();
    this.projectsService.mutateProject(this.project().id, (current) =>
      applyDeleteProjectTask(current, task.id),
    );
    this.showToast(`Tarea «${task.name}» eliminada`);
  }

  protected toggleShowAllTasks(): void {
    this.showAllTasks.update((curr) => !curr);
  }

  // --- Photos Drawer & Lightbox Actions ---

  protected onUploadPhotos(): void {
    this.isPhotosDrawerOpen.set(true);
  }

  protected closePhotosDrawer(): void {
    this.isPhotosDrawerOpen.set(false);
  }

  protected onPhotosSaved(photos: readonly CreateProjectPhotoDto[]): void {
    const p = this.project();
    let createdCount = 0;
    let firstCode = '';

    this.projectsService.mutateProject(p.id, (current) => {
      const result = applyAddProjectPhotos(current, photos);
      createdCount = result.created.length;
      firstCode = result.created[0]?.code ?? '';
      return result.project;
    });

    this.closePhotosDrawer();

    if (createdCount === 1) {
      this.showToast(`Fotografía ${firstCode} subida al proyecto`);
    } else if (createdCount > 1) {
      this.showToast(`${createdCount} fotografías subidas al proyecto`);
    }
  }

  protected openPhotoLightbox(photo: ProjectPhoto): void {
    this.selectedPhoto.set(photo);
  }

  protected closePhotoLightbox(): void {
    this.selectedPhoto.set(null);
  }

  protected removePhoto(photo: ProjectPhoto, event?: Event): void {
    event?.stopPropagation();
    this.projectsService.mutateProject(this.project().id, (current) =>
      applyDeleteProjectPhoto(current, photo.id),
    );
    if (this.selectedPhoto()?.id === photo.id) {
      this.selectedPhoto.set(null);
    }
    this.showToast(`Fotografía ${photo.code} eliminada`);
  }

  // --- Team Drawer Actions ---

  protected onAssignTeam(): void {
    this.isTeamDrawerOpen.set(true);
  }

  protected closeTeamDrawer(): void {
    this.isTeamDrawerOpen.set(false);
  }

  protected onTeamSaved(members: readonly SaveProjectTeamMemberDto[]): void {
    const p = this.project();
    let savedCount = 0;
    let firstMemberName = '';

    this.projectsService.mutateProject(p.id, (current) => {
      const result = applySaveProjectTeam(current, members);
      savedCount = result.saved.length;
      firstMemberName = result.saved[0]?.name ?? '';
      return result.project;
    });

    this.closeTeamDrawer();

    if (savedCount === 0) {
      this.showToast('Se actualizó el equipo de trabajo del proyecto');
    } else if (savedCount === 1) {
      this.showToast(`${firstMemberName} asignado al equipo del proyecto`);
    } else {
      this.showToast(`Equipo actualizado con ${savedCount} integrantes`);
    }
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
    switch (status) {
      case 'in_progress':
        return 'En curso';
      case 'completed':
        return 'Completado';
      case 'not_started':
        return 'Sin iniciar';
      case 'cancelled':
        return 'Cancelado';
    }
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
