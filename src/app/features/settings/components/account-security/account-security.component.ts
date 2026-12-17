import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { Observable } from 'rxjs';

import { ApiService } from '@core/http/api.service';
import { NotificationService } from '@core/notifications/services/notification.service';
import { BadgeComponent } from '@shared/components/badge/badge.component';
import { ButtonComponent } from '@shared/components/button/button.component';
import { CardComponent } from '@shared/components/card/card.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import type { IconName } from '@shared/components/icon/icon-registry';
import { InputFieldComponent } from '@shared/components/input-field/input-field.component';
import { isAppError } from '@shared/models/app-error.model';
import { SgDatePipe } from '@shared/pipes/sg-date.pipe';

interface Session {
  readonly id: string;
  readonly userAgent: string | null;
  readonly ip: string | null;
  readonly lastActiveAt: string;
  readonly current: boolean;
}

const SILENT = { silentError: true } as const;

/** «Chrome en Windows» a partir del agente del navegador. */
export function describeDevice(userAgent: string | null): string {
  const ua = userAgent ?? '';
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox'
    : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '';
  const system = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows'
    : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
  return browser && system ? `${browser} en ${system}` : browser || system || 'Dispositivo desconocido';
}

/** Icono según el equipo. Un iPad que se presenta como Mac no se puede distinguir de uno. */
export function deviceIcon(userAgent: string | null): IconName {
  const ua = userAgent ?? '';
  // Las tabletas Android no dicen «Mobile».
  if (/iPad|Tablet|Android(?!.*Mobile)/.test(ua)) return 'tablet';
  if (/iPhone|Android|Mobile/.test(ua)) return 'smartphone';
  return /Windows|Mac OS|Linux|CrOS/.test(ua) ? 'monitor' : 'globe';
}

/** Verificación en dos pasos y sesiones abiertas de la propia cuenta. */
@Component({
  selector: 'sg-account-security',
  imports: [BadgeComponent, ButtonComponent, CardComponent, FormsModule, IconComponent, InputFieldComponent, SgDatePipe],
  templateUrl: './account-security.component.html',
  styleUrl: './account-security.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountSecurityComponent {
  private readonly api = inject(ApiService);
  private readonly notifications = inject(NotificationService);

  readonly show = input<'both' | 'twoFactor' | 'sessions'>('both');

  protected readonly device = describeDevice;
  protected readonly deviceIcon = deviceIcon;
  readonly status = signal<{ enabled: boolean; recoveryCodesLeft: number } | null>(null);
  readonly sessions = signal<readonly Session[]>([]);
  /** Paso abierto del formulario de dos factores. */
  readonly step = signal<'idle' | 'password' | 'scan' | 'codes' | 'disable'>('idle');
  readonly setup = signal<{ qr: string; secret: string } | null>(null);
  readonly recoveryCodes = signal<readonly string[]>([]);
  readonly busy = signal(false);

  password = '';
  code = '';

  constructor() {
    this.loadStatus();
    this.loadSessions();
  }

  open(step: 'password' | 'disable' | 'idle'): void {
    this.password = '';
    this.code = '';
    this.setup.set(null);
    this.step.set(step);
  }

  start(): void {
    this.run(this.api.post<{ qr: string; secret: string }>('/auth/2fa/setup', { password: this.password }, SILENT), (setup) => {
      this.setup.set(setup);
      this.password = '';
      this.step.set('scan');
    });
  }

  confirm(): void {
    this.run(this.api.post<{ recoveryCodes: string[] }>('/auth/2fa/enable', { code: this.code }, SILENT), (result) => {
      this.recoveryCodes.set(result.recoveryCodes);
      this.step.set('codes');
      this.loadStatus();
    });
  }

  disable(): void {
    this.run(this.api.post('/auth/2fa/disable', { password: this.password, code: this.code }, SILENT), () => {
      this.open('idle');
      this.loadStatus();
    });
  }

  copyCodes(): void {
    void navigator.clipboard?.writeText(this.recoveryCodes().join('\n'));
  }

  revoke(id: string): void {
    this.run(this.api.delete(`/auth/sessions/${id}`, SILENT), () => this.loadSessions());
  }

  revokeOthers(): void {
    this.run(this.api.post('/auth/sessions/revoke-others', {}, SILENT), () => this.loadSessions());
  }

  private loadStatus(): void {
    this.api.get<{ enabled: boolean; recoveryCodesLeft: number }>('/auth/2fa', SILENT).subscribe({
      next: (status) => this.status.set(status),
      error: () => undefined,
    });
  }

  private loadSessions(): void {
    this.api.get<Session[]>('/auth/sessions', SILENT).subscribe({
      next: (sessions) => this.sessions.set(sessions),
      error: () => undefined,
    });
  }

  private run<T>(request: Observable<T>, done: (value: T) => void): void {
    this.busy.set(true);
    request.subscribe({
      next: (value) => {
        this.busy.set(false);
        done(value);
      },
      error: (error: unknown) => {
        this.busy.set(false);
        this.notifications.error(isAppError(error) ? error.userMessage : 'Inténtalo nuevamente.');
      },
    });
  }
}
