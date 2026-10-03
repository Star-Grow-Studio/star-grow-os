import { DestroyRef, Injectable, inject, signal } from '@angular/core';

import {
  NOTIFICATION_DEFAULT_DURATION_MS,
  NOTIFICATION_ERROR_DURATION_MS,
  type AppNotification,
  type NotificationInput,
} from '@core/notifications/models/app-notification.model';

/**
 * Estado global de notificaciones de interfaz.
 *
 * Los servicios y features publican mensajes aquí; el componente compartido
 * `sg-notification-host` es el único responsable de renderizarlos.
 */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly destroyRef = inject(DestroyRef);
  private readonly items = signal<readonly AppNotification[]>([]);
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  private sequence = 0;

  /** Notificaciones activas (más recientes al final). */
  readonly notifications = this.items.asReadonly();

  constructor() {
    this.destroyRef.onDestroy(() => this.clearTimers());
  }

  /** Publica una notificación y devuelve su identificador. */
  push(input: NotificationInput): string {
    const notification: AppNotification = {
      id: this.nextId(),
      severity: input.severity,
      message: input.message,
      title: input.title,
      durationMs:
        input.durationMs ??
        (input.severity === 'error'
          ? NOTIFICATION_ERROR_DURATION_MS
          : NOTIFICATION_DEFAULT_DURATION_MS),
      dismissible: input.dismissible ?? true,
    };

    this.items.update((current) => [...current, notification]);
    this.scheduleRemoval(notification);

    return notification.id;
  }

  success(message: string, title?: string): string {
    return this.push({ severity: 'success', message, title });
  }

  error(message: string, title?: string): string {
    return this.push({ severity: 'error', message, title });
  }

  warning(message: string, title?: string): string {
    return this.push({ severity: 'warning', message, title });
  }

  info(message: string, title?: string): string {
    return this.push({ severity: 'info', message, title });
  }

  /** Descarta una notificación concreta. */
  dismiss(id: string): void {
    this.cancelTimer(id);
    this.items.update((current) => current.filter((item) => item.id !== id));
  }

  /** Descarta todas las notificaciones activas. */
  clear(): void {
    this.clearTimers();
    this.items.set([]);
  }

  private scheduleRemoval(notification: AppNotification): void {
    if (notification.durationMs <= 0) {
      return;
    }

    const timer = setTimeout(() => this.dismiss(notification.id), notification.durationMs);
    this.timers.set(notification.id, timer);
  }

  private cancelTimer(id: string): void {
    const timer = this.timers.get(id);

    if (timer !== undefined) {
      clearTimeout(timer);
      this.timers.delete(id);
    }
  }

  private clearTimers(): void {
    for (const timer of this.timers.values()) {
      clearTimeout(timer);
    }

    this.timers.clear();
  }

  private nextId(): string {
    this.sequence += 1;

    return `notification-${this.sequence}`;
  }
}
