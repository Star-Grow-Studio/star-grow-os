import { ChangeDetectionStrategy, Component, OnInit, inject, input, output, signal } from '@angular/core';


import { ProjectMembersService, type ProjectMember } from '../../services/project-members.service';
import { ButtonComponent } from '@shared/components/button/button.component';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';
import { trackChanges } from '@shared/utils/unsaved-changes';

/** Elige quién ve el proyecto. Se crea al abrir y se destruye al cerrar. */
@Component({
  selector: 'sg-project-members-modal',
  standalone: true,
  imports: [SkeletonComponent, ButtonComponent, ],
  templateUrl: './project-members-modal.component.html',
  styleUrl: './project-members-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'cancel()' },
})
export class ProjectMembersModalComponent implements OnInit {
  private readonly service = inject(ProjectMembersService);

  readonly projectId = input.required<string>();
  readonly closeModal = output<void>();
  readonly saved = output<number>();

  protected readonly members = signal<readonly ProjectMember[] | null>(null);
  protected readonly selected = signal<ReadonlySet<string>>(new Set());
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  private readonly changes = trackChanges(() => [...this.selected()].sort());

  ngOnInit(): void {
    this.service.list(this.projectId()).subscribe({
      next: (members) => {
        this.members.set(members);
        this.selected.set(new Set(members.filter((c) => c.assigned).map((c) => c.userId)));
        this.changes.start();
      },
      error: () => this.error.set('No pudimos cargar las personas.'),
    });
  }

  protected toggle(userId: string): void {
    this.selected.update((ids) => {
      const next = new Set(ids);
      if (!next.delete(userId)) next.add(userId);
      return next;
    });
  }

  protected cancel(): void {
    if (!this.busy()) this.changes.leave(() => this.closeModal.emit());
  }

  protected save(): void {
    if (this.busy() || !this.members()) return;
    this.busy.set(true);
    this.error.set(null);
    this.service.save(this.projectId(), [...this.selected()]).subscribe({
      next: () => this.saved.emit(this.selected().size),
      error: () => {
        this.busy.set(false);
        this.error.set('No se pudieron guardar los cambios. Inténtalo de nuevo.');
      },
    });
  }
}
