import { ChangeDetectionStrategy, Component, HostListener, computed, input, output, signal, viewChild } from '@angular/core';

import { ButtonComponent } from '@shared/components/button/button.component';
import { trackChanges } from '@shared/utils/unsaved-changes';

import { ProjectInviteFormComponent } from '../project-invite-form/project-invite-form.component';

/** Invita a alguien al equipo sin salir de lo que se está haciendo. Montar con `@if`. */
@Component({
  selector: 'sg-project-invite-modal',
  imports: [ButtonComponent, ProjectInviteFormComponent],
  templateUrl: './project-invite-modal.component.html',
  styleUrl: '../project-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectInviteModalComponent {
  readonly projectId = input.required<string>();
  /** Panel lateral en lugar de ventana centrada, para abrirlo sobre otro panel. */
  readonly panel = input(false);
  readonly closeModal = output<void>();
  /** Aviso con el resultado del envío. */
  readonly sent = output<string>();

  protected readonly email = signal('');
  private readonly form = viewChild(ProjectInviteFormComponent);
  protected readonly busy = computed(() => this.form()?.busy() ?? false);
  private readonly changes = trackChanges(() => this.email());

  constructor() {
    this.changes.start();
  }

  protected send(): void {
    this.form()?.send();
  }

  @HostListener('document:keydown.escape')
  protected close(): void {
    if (!this.busy()) this.changes.leave(() => this.closeModal.emit());
  }
}
