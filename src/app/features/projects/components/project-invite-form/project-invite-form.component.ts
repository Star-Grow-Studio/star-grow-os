import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, model, output, signal } from '@angular/core';

import { IconComponent } from '@shared/components/icon/icon.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import type { AppError } from '@shared/models/app-error.model';

import { ProjectWorkService } from '../../services/project-work.service';

/** Invita por correo a alguien sin cuenta. Se envía al momento y entra al equipo cuando acepta. */
@Component({
  selector: 'sg-project-invite-form',
  imports: [IconComponent, SelectComponent],
  templateUrl: './project-invite-form.component.html',
  styleUrl: './project-invite-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectInviteFormComponent implements OnInit {
  private readonly work = inject(ProjectWorkService);

  readonly projectId = input.required<string>();
  /** En una modal, el texto de ayuda y los botones los pone la modal. */
  readonly inModal = input(false);
  /** Lo escrito y aún sin enviar. */
  readonly email = model('');
  /** Aviso con el resultado del envío. */
  readonly sent = output<string>();

  private readonly chosenRole = signal<string | null>(null);
  protected readonly role = computed(() => this.chosenRole() ?? this.work.defaultRole());
  protected readonly roleOptions = computed<readonly SelectOption[]>(() => {
    const names = this.work.activeRoles().map((role) => role.name);
    return (names.includes(this.role()) ? names : [this.role(), ...names]).map((name) => ({ value: name, label: name }));
  });
  readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    if (!this.work.roles().length) this.work.loadRoles().subscribe({ error: () => undefined });
  }

  protected onEmail(value: string): void {
    this.email.set(value);
    this.error.set(null);
  }

  protected onRole(value: string): void {
    this.chosenRole.set(value);
  }

  send(): void {
    const email = this.email().trim();
    if (this.busy()) return;
    if (!/^\S+@\S+\.\S+$/.test(email)) return this.error.set('Ingresa un correo electrónico válido.');
    this.busy.set(true);
    this.error.set(null);
    this.work.invite(this.projectId(), { email, role: this.role() }).subscribe({
      next: ({ emailSent }) => {
        this.busy.set(false);
        this.email.set('');
        this.sent.emit(
          emailSent === null
            ? `${email} ya tenía una invitación pendiente. Al aceptarla entrará también a este proyecto.`
            : emailSent
              ? `Invitación enviada a ${email}. Entrará al equipo cuando la acepte.`
              : `La invitación de ${email} quedó creada, pero el correo no salió. Reenvíala desde el equipo del proyecto.`,
        );
      },
      error: (error: AppError) => {
        this.busy.set(false);
        this.error.set(error.userMessage || 'No se pudo enviar. Inténtalo de nuevo.');
      },
    });
  }
}
