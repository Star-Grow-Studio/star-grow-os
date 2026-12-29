import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';

import { ApiService } from '@core/http/api.service';
import { Outbox } from '@core/offline/outbox.service';
import { NotificationService } from '@core/notifications/services/notification.service';
import { IconComponent } from '@shared/components/icon/icon.component';
import type { IconName } from '@shared/components/icon/icon-registry';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';

import { PermissionService } from '@core/permissions/services/permission.service';

import { ProjectInviteModalComponent } from '../../../projects/components/project-invite-modal/project-invite-modal.component';
import { ProjectLocationModalComponent } from '../../../projects/components/project-location-modal/project-location-modal.component';
import { AreasService } from '../../../projects/services/areas.service';
import { ProjectWorkService } from '../../../projects/services/project-work.service';
import { assignablePeople } from '../../../projects/utils/assignable-people.util';
import type { AssignmentPriority } from '../../models/assignment.model';
import { AssignmentsApiService, type Assignee } from '../../services/assignments-api.service';
import { DateFieldComponent } from '@shared/components/date-field/date-field.component';
import { ButtonComponent } from '@shared/components/button/button.component';
import { trackChanges } from '@shared/utils/unsaved-changes';

/** Alta de una asignación en cuatro pasos, con los botones siempre a la vista. */
@Component({
  selector: 'sg-assignment-new',
  standalone: true,
  imports: [ProjectInviteModalComponent, ButtonComponent, DateFieldComponent, IconComponent, SelectComponent, ProjectLocationModalComponent],
  templateUrl: './assignment-new.page.html',
  styleUrl: './assignment-new.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AssignmentNewPage {
  private readonly service = inject(AssignmentsApiService);
  private readonly api = inject(ApiService);
  private readonly areasService = inject(AreasService);
  private readonly work = inject(ProjectWorkService);
  protected readonly canInvite = inject(PermissionService).hasBackendPermission('users:create');
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  private readonly outbox = inject(Outbox);

  protected readonly steps = ['Qué y dónde', 'Responsable', 'Fechas', 'Tareas'] as const;
  protected readonly stepMeta: readonly { title: string; description: string; icon: IconName }[] = [
    {
      title: '¿Qué hay que hacer y dónde?',
      description: 'Una asignación es trabajo de campo para un colaborador, con ubicación y evidencias. Elige el proyecto y la zona, y descríbela.',
      icon: 'map-pin',
    },
    {
      title: '¿Quién la va a hacer?',
      description: 'Selecciona al colaborador que recibirá la asignación y sus notificaciones.',
      icon: 'user',
    },
    {
      title: '¿Para cuándo?',
      description: 'Define el plazo, la urgencia y cuánto tiempo debería tomar.',
      icon: 'calendar',
    },
    {
      title: 'Tareas y confirmación',
      description: 'Divide el trabajo en pasos verificables y revisa antes de crear.',
      icon: 'list-check',
    },
  ];
  protected readonly step = signal(0);
  /** 1 al avanzar, -1 al retroceder: orienta la animación del panel. */
  protected readonly direction = signal(1);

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
  /** Tarea escrita que aún no se agrega a la lista. */
  protected readonly taskDraft = signal('');
  protected readonly search = signal('');
  protected readonly locationOpen = signal(false);

  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly missingLocation = signal(false);

  protected readonly projectOptions = signal<readonly SelectOption[]>([]);
  protected readonly assignees = signal<readonly Assignee[]>([]);
  /** Todo el equipo del proyecto primero; después, el resto de la empresa. */
  private readonly candidates = computed(() =>
    assignablePeople(this.assignees(), this.work.workOf(this.projectId())),
  );
  protected readonly visibleAssignees = computed(() => {
    const term = this.search().trim().toLowerCase();
    return this.candidates().people.filter((p) => `${p.name} ${p.email} ${p.teamRole ?? ''}`.toLowerCase().includes(term));
  });
  protected readonly unavailable = computed(() => {
    const term = this.search().trim().toLowerCase();
    return this.candidates().unavailable.filter((p) => p.name.toLowerCase().includes(term));
  });
  protected readonly inviting = signal(false);
  protected readonly inviteNotice = signal<string | null>(null);
  protected readonly selectedAssignee = computed(
    () => this.assignees().find((p) => p.userId === this.assigneeId()) ?? null,
  );
  protected readonly summary = computed(() => {
    const area = this.hierarchy().find((a) => a.id === this.areaId());
    const sub = area?.subareas.find((s) => s.id === this.subareaId());
    return {
      project: this.projectOptions().find((p) => p.value === this.projectId())?.label ?? '',
      assignee: this.selectedAssignee()?.name ?? '',
      location: area ? (sub ? `${area.name} › ${sub.name}` : area.name) : 'Área general',
    };
  });

  /** Lo elegido en cada paso, mostrado bajo su nombre en el indicador. */
  protected readonly stepHints = computed<readonly string[]>(() => [
    this.summary().project.split(' · ')[0] || 'Proyecto y título',
    this.summary().assignee || 'Colaborador',
    this.dueDate() ? `Vence ${this.formatDate(this.dueDate())}` : 'Plazo y prioridad',
    this.tasks().length ? `${this.tasks().length} ${this.tasks().length === 1 ? 'tarea' : 'tareas'}` : 'Revisar y crear',
  ]);

  protected readonly progress = computed(() => this.step() / (this.steps.length - 1));

  /** Porcentaje de datos obligatorios ya completos. */
  protected readonly completion = computed(() => {
    const checks = [
      !!this.projectId(),
      this.title().trim().length >= 2,
      !this.missingLocation(),
      !!this.assigneeId(),
      !!this.dueDate(),
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  });

  protected readonly priorityLevel = computed(
    () => this.priorities.find((p) => p.value === this.priority())?.level ?? 'medium',
  );

  protected readonly durationLabel = computed(
    () => this.durations.find((d) => d.minutes === this.estimatedMinutes())?.label ?? '',
  );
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

  protected readonly priorities: readonly {
    value: AssignmentPriority;
    level: 'high' | 'medium' | 'low';
    hint: string;
  }[] = [
    { value: 'Alta', level: 'high', hint: 'Atender primero' },
    { value: 'Media', level: 'medium', hint: 'Ritmo normal' },
    { value: 'Baja', level: 'low', hint: 'Cuando haya espacio' },
  ];

  protected readonly duePresets = [
    { label: 'Hoy', iso: offsetDate(0) },
    { label: 'Mañana', iso: offsetDate(1) },
    { label: 'En 3 días', iso: offsetDate(3) },
    { label: 'En 1 semana', iso: offsetDate(7) },
    { label: 'En 2 semanas', iso: offsetDate(14) },
  ];
  protected readonly durations = [15, 30, 45, 60, 120, 180, 240, 480].map((minutes) => ({
    minutes,
    label: minutes < 60 ? `${minutes} min` : `${minutes / 60} h`,
  }));

  private readonly changes = trackChanges(() => [
    this.projectId(),
    this.areaId(),
    this.subareaId(),
    this.assigneeId(),
    this.title(),
    this.description(),
    this.priority(),
    this.startDate(),
    this.dueDate(),
    this.estimatedMinutes(),
    this.tasks(),
    this.taskDraft(),
  ]);

  constructor() {
    this.changes.start();
    this.api
      .get<{ items: { id: string; name: string; code: string }[] }>('/projects', { params: { limit: 100 } })
      .subscribe({
        next: (page) =>
          this.projectOptions.set(page.items.map((p) => ({ value: p.id, label: `${p.name} · ${p.code}` }))),
        error: () => this.errorMessage.set('No se pudieron cargar los proyectos. Vuelve a abrir esta pantalla con conexión.'),
      });
    this.service.assignees().subscribe((people) => {
      this.assignees.set(people);
      // Con un único colaborador no hay nada que decidir: queda preseleccionado.
      if (people.length === 1 && !this.assigneeId()) {
        const untouched = !this.changes.dirty();
        this.assigneeId.set(people[0].userId);
        if (untouched) this.changes.start();
      }
    });
  }

  protected onProjectChange(projectId: string): void {
    this.projectId.set(projectId);
    this.areaId.set('');
    this.subareaId.set('');
    this.loadedProject.set('');
    this.missingLocation.set(false);
    this.closeInvite();
    // Sin conexión no hay equipo: se elige entre los colaboradores guardados.
    this.work.load(projectId).subscribe({ error: () => undefined });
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

  protected addTask(): void {
    const task = this.taskDraft().trim();
    if (!task || this.tasks().length >= 30) return;
    this.tasks.update((tasks) => [...tasks, task]);
    this.taskDraft.set('');
  }

  protected onInviteSent(notice: string): void {
    this.closeInvite();
    this.inviteNotice.set(notice);
  }

  protected closeInvite(): void {
    this.inviting.set(false);
    this.inviteNotice.set(null);
  }

  protected selectAssignee(userId: string): void {
    this.assigneeId.set(userId);
    if (this.errorMessage()) this.errorMessage.set(null);
  }

  protected initials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase() || '?';
  }

  /** Color estable por persona (0–5) para distinguir avatares. */
  protected toneOf(id: string): number {
    let hash = 0;
    for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) | 0;
    return Math.abs(hash) % 6;
  }

  protected formatDate(iso: string): string {
    if (!iso) return '—';
    const [y, m, d] = iso.split('-').map(Number);
    return DATE_FORMAT.format(new Date(y, m - 1, d));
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
    this.direction.set(step < this.step() ? -1 : 1);
    this.step.set(step);
  }

  /** Valida el paso actual y avanza; en el último, crea la asignación. */
  protected next(): void {
    if (this.saving()) return;
    const problem = this.validate(this.step());
    this.errorMessage.set(problem);
    if (problem) return;
    if (this.step() < this.steps.length - 1) {
      this.direction.set(1);
      this.step.update((step) => step + 1);
      return;
    }

    // Lo escrito sin pulsar «Agregar» también cuenta.
    this.addTask();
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
      }, { project: this.summary().project, assignee: this.summary().assignee })
      .subscribe({
        next: (created) => {
          if (created) this.notifications.success(`${created.code} asignada a ${created.assigneeName}`);
          else this.notifications.info('Guardada en este dispositivo. Se enviará al volver la conexión.');
          this.changes.discard();
          void this.router.navigate(['/app/assignments']);
        },
        error: (error: { kind?: string; userMessage?: string }) => {
          this.saving.set(false);
          this.errorMessage.set(
            error.kind === 'network' && !this.outbox.available()
              ? 'Sin conexión. Para crear asignaciones sin red, inicia sesión con «Recordarme».'
              : (error.userMessage ?? 'No se pudo crear la asignación.'),
          );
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

const DATE_FORMAT = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short' });

/** Fecha local en formato `YYYY-MM-DD`. */
function today(): string {
  return offsetDate(0);
}

/** Fecha local `YYYY-MM-DD` desplazada `days` días desde hoy. */
function offsetDate(days: number): string {
  const now = new Date();
  now.setDate(now.getDate() + days);
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}
