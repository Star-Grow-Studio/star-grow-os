import { Injectable, computed, signal } from '@angular/core';

/**
 * Estado global de carga de la aplicación.
 *
 * Mantiene un contador de operaciones activas para que múltiples peticiones
 * concurrentes no oculten el indicador antes de tiempo. Es la única fuente de
 * verdad del loading global (los componentes no duplican flags propios).
 */
@Injectable({ providedIn: 'root' })
export class LoadingService {
  private readonly activeOperations = signal(0);

  /** `true` mientras exista al menos una operación en curso. */
  readonly loading = computed(() => this.activeOperations() > 0);

  /** Número de operaciones registradas actualmente (diagnóstico/tests). */
  readonly pendingOperations = this.activeOperations.asReadonly();

  /** Registra el inicio de una operación. */
  show(): void {
    this.activeOperations.update((count) => count + 1);
  }

  /** Registra el fin de una operación (nunca baja de cero). */
  hide(): void {
    this.activeOperations.update((count) => Math.max(0, count - 1));
  }

  /** Reinicia el contador (por ejemplo tras un fallo irrecuperable). */
  reset(): void {
    this.activeOperations.set(0);
  }
}
