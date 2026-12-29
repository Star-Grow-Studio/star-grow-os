import { DestroyRef, Injectable, computed, inject, signal, untracked } from '@angular/core';

/**
 * Cambios sin guardar de toda la aplicación. Conoce los formularios abiertos, así que protege
 * cualquier salida (menú, botón Atrás, recargar) sin que cada página tenga que ocuparse.
 * La pregunta la pinta `UnsavedChangesDialogComponent` en la raíz.
 */
@Injectable({ providedIn: 'root' })
export class UnsavedChangesService {
  private readonly pending = signal<((leave: boolean) => void) | null>(null);
  private readonly open = new Set<ChangeTracker>();
  readonly asking = computed(() => this.pending() !== null);
  /** Un mismo Escape cierra la pregunta y llega también al formulario: no debe volver a abrirla. */
  private justAnswered = false;

  register(tracker: ChangeTracker): () => void {
    this.open.add(tracker);
    return () => this.open.delete(tracker);
  }

  /** ¿Hay algún formulario abierto con cambios? */
  dirty(): boolean {
    return [...this.open].some((tracker) => tracker.dirty());
  }

  /** Pregunta una sola vez por todo lo pendiente; si la persona sale, deja de protegerlo. */
  canLeave(): boolean | Promise<boolean> {
    if (!this.dirty()) return true;
    return this.confirm().then((leave) => {
      if (leave) this.discard();
      return leave;
    });
  }

  /** La persona ya aceptó perder los cambios: no se vuelve a preguntar por ellos. */
  discard(): void {
    this.open.forEach((tracker) => tracker.dirty() && tracker.discard());
  }

  /** `true` si la persona decide salir y perder los cambios. */
  confirm(): Promise<boolean> {
    if (this.justAnswered) return Promise.resolve(false);
    // Otra salida mientras se pregunta (p. ej. Atrás): la respuesta vale para la más reciente.
    untracked(this.pending)?.(false);
    return new Promise((resolve) => this.pending.set(resolve));
  }

  answer(leave: boolean): void {
    const resolve = untracked(this.pending);
    this.pending.set(null);
    this.justAnswered = true;
    setTimeout(() => (this.justAnswered = false));
    resolve?.(leave);
  }
}

export interface ChangeTracker {
  dirty(): boolean;
  /** Toma lo que hay ahora como punto de partida. Llamar al terminar de rellenar el formulario. */
  start(): void;
  /** Deja de vigilar hasta el próximo `start`. */
  discard(): void;
  /** Cierra de inmediato si no hay cambios; si los hay, pregunta antes. */
  leave(close: () => void): void;
}

/**
 * Detecta si un formulario cambió desde que se abrió y lo protege al salir de la página. `read`
 * devuelve sus valores (datos serializables). `isOpen` es obligatorio si el componente sigue
 * vivo con el formulario cerrado. Debe llamarse en un contexto de inyección.
 */
export function trackChanges(read: () => unknown, isOpen: () => boolean = () => true): ChangeTracker {
  const service = inject(UnsavedChangesService);
  const snapshot = () => JSON.stringify(read());
  let baseline: string | null = null;
  const tracker: ChangeTracker = {
    // Sin memorizar: también vale para formularios que no usan signals.
    dirty: () => baseline !== null && untracked(isOpen) && baseline !== untracked(snapshot),
    start: () => {
      baseline = untracked(snapshot);
    },
    discard: () => {
      baseline = null;
    },
    leave: (close) => {
      if (!tracker.dirty()) return close();
      void service.confirm().then((leave) => {
        if (!leave) return;
        tracker.discard();
        close();
      });
    },
  };
  inject(DestroyRef).onDestroy(service.register(tracker));
  return tracker;
}
