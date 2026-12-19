import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';

import { ApiService } from '@core/http/api.service';
import { NotificationService } from '@core/notifications/services/notification.service';
import { IconComponent } from '@shared/components/icon/icon.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';

import { ProjectLocationModalComponent } from '../../../projects/components/project-location-modal/project-location-modal.component';
import { AreasService } from '../../../projects/services/areas.service';
import type { AssignmentPriority } from '../../models/assignment.model';
import { AssignmentsApiService, type Assignee } from '../../services/assignments-api.service';
import { DateFieldComponent } from '@shared/components/date-field/date-field.component';
import { ButtonComponent } from '@shared/components/button/button.component';

/** Alta de una asignación en cuatro pasos, con los botones siempre a la vista. */
@Component({
  selector: 'sg-assignment-new',
  standalone: true,
  imports: [ButtonComponent, DateFieldComponent, IconComponent, SelectComponent, ProjectLocationModalComponent],
  templateUrl: './assignment-new.page.html',
  styleUrl: './assignment-new.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AssignmentNewPage {
  private readonly service = inject(AssignmentsApiService);
  private readonly api = inject(ApiService);
  private readonly areasService = inject(AreasService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);

  protected readonly steps = ['Qué y dónde', 'Responsable', 'Fechas', 'Tareas'] as const;
  protected readonly step = signal(0);

  protected readonly projectId = signal('');
  protected readonly areaId = signal('');
  protected readonly subareaId = signal('');
  protected readonly assigneeId = signal('');
  protected readonly title = signal('');
  protected readonly description = signal('');
  protected readonly priority = signal<AssignmentPriority>('Media');
  protected readonly startDate = signal(today());
  protected readonly dueDate = signal('');
  protected readonly estimatedMinutes = signal(120);
  protected readonly tasks = signal<readonly string[]>([]);
  protected readonly search = signal('');
  protected readonly locationOpen = signal(false);

  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly missingLocation = signal(false);

  protected readonly projectOptions = signal<readonly SelectOption[]>([]);
  protected readonly assignees = signal<readonly Assignee[]>([]);
  protected readonly visibleAssignees = computed(() => {
    const term = this.search().trim().toLowerCase();
    return this.assignees().filter((p) => `${p.name} ${p.email}`.toLowerCase().includes(term));
  });
  protected readonly summary = computed(() => ({
    project: this.projectOptions().find((p) => p.value === this.projectId())?.label ?? '',
    assignee: this.assignees().find((p) => p.userId === this.assigneeId())?.name ?? '',
  }));
  private readonly loadedProject = signal('');

  private readonly hierarchy = computed(() => {
    const id = this.loadedProject();
    return id ? this.areasService.getHierarchyByProject(id) : [];
  });

  protected readonly areaOptions = computed<readonly SelectOption[]>(() => [
    { value: '', label: 'Área general del proyecto' },
    ...this.hierarchy().map((area) => ({ value: area.id, label: area.name })),
  ]);

  protected readonly subareaOptions = computed<readonly SelectOption[]>(() => [
    { value: '', label: 'Sin subárea específica' },
    ...(this.hierarchy().find((area) => area.id === this.areaId())?.subareas ?? []).map((sub) => ({
      value: sub.id,
      label: sub.name,
    })),
  ]);

  protected readonly priorities: readonly AssignmentPriority[] = ['Alta', 'Media', 'Baja'];
  protected readonly durations = [15, 30, 45, 60, 120, 180, 240, 480].map((minutes) => ({
    minutes,
    label: minutes < 60 ? `${minutes} min` : `${minutes / 60} h`,
  }));

  constructor() {
    this.api
      .get<{ items: { id: string; name: string; code: string }[] }>('/projects', { params: { limit: 100 } })
      .subscribe((page) =>
        this.projectOptions.set(page.items.map((p) => ({ value: p.id, label: `${p.name} · ${p.code}` }))),
      );
    this.service.assignees().subscribe((people) => this.assignees.set(people));
  }

  protected onProjectChange(projectId: string): void {
    this.projectId.set(projectId);
    this.areaId.set('');
    this.subareaId.set('');
    this.loadedProject.set('');
    this.missingLocation.set(false);
    this.areasService.load(projectId).subscribe(() => {
      if (this.projectId() === projectId) this.loadedProject.set(projectId);
    });
    this.api
      .get<{ latitude: number | null }>(`/projects/${projectId}/location`)
      .subscribe((location) => {
        if (this.projectId() === projectId) this.missingLocation.set(location.latitude === null);
      });
  }

  protected onAreaChange(areaId: string): void {
    this.areaId.set(areaId);
    this.subareaId.set('');
  }

  protected addTask(input: HTMLInputElement): void {
    const task = input.value.trim();
    if (task && this.tasks().length < 30) {
      this.tasks.update((tasks) => [...tasks, task]);
      input.value = '';
    }
    input.focus();
  }

  protected removeTask(index: number): void {
    this.tasks.update((tasks) => tasks.filter((_, i) => i !== index));
  }

  protected onLocationSaved(): void {
    this.locationOpen.set(false);
    this.missingLocation.set(false);
    this.errorMessage.set(null);
  }

  protected goTo(step: number): void {
    this.errorMessage.set(null);
    this.step.set(step);
  }

  /** Valida el paso actual y avanza; en el último, crea la asignación. */
  protected next(): void {
    if (this.saving()) return;
    const problem = this.validate(this.step());
    this.errorMessage.set(problem);
    if (problem) return;
    if (this.step() < this.steps.length - 1) {
      this.step.update((step) => step + 1);
      return;
    }

    this.saving.set(true);
    this.service
      .create({
        projectId: this.projectId(),
        areaId: this.subareaId() || this.areaId() || undefined,
        assigneeId: this.assigneeId(),
        title: this.title().trim(),
        description: this.description().trim() || undefined,
        priority: this.priority(),
        startDate: this.startDate() || undefined,
        dueDate: this.dueDate(),
        estimatedMinutes: this.estimatedMinutes(),
        tasks: this.tasks(),
      })
      .subscribe({
        next: (created) => {
          this.notifications.success(`${created.code} asignada a ${created.assigneeName}`);
          void this.router.navigate(['/app/assignments']);
        },
        error: (error: { userMessage?: string }) => {
          this.saving.set(false);
          this.errorMessage.set(error.userMessage ?? 'No se pudo crear la asignación.');
        },
      });
  }

  private validate(step: number): string | null {
    if (step === 0) {
      if (!this.projectId()) return 'Selecciona el proyecto.';
      if (this.missingLocation()) return 'Define la ubicación del proyecto antes de asignar trabajo.';
      if (this.title().trim().length < 2) return 'El título de la asignación es obligatorio.';
    }
    if (step === 1 && !this.assigneeId()) return 'Selecciona el colaborador.';
    if (step === 2) {
      if (!this.dueDate()) return 'La fecha límite es obligatoria.';
      if (this.startDate() && this.startDate() > this.dueDate()) {
        return 'La fecha límite no puede ser anterior a la de inicio.';
      }
    }
    return null;
  }
}

/** Fecha local en formato `YYYY-MM-DD`. */
function today(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}
