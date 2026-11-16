import { Injectable, signal } from '@angular/core';

export interface ClosableSelect {
  close(): void;
}

/**
 * Servicio coordinador de selectores.
 *
 * Garantiza que en toda la aplicación sólo un selector / dropdown
 * pueda estar desplegado a la vez, cerrando automáticamente el anterior
 * cuando otro se abre.
 */
@Injectable({
  providedIn: 'root',
})
export class SelectCoordinatorService {
  private readonly activeSelect = signal<ClosableSelect | null>(null);

  /**
   * Registra la apertura de un selector y cierra cualquier otro que esté abierto.
   */
  registerOpen(select: ClosableSelect): void {
    const current = this.activeSelect();
    if (current && current !== select) {
      try {
        current.close();
      } catch {
        // Ignorar si ya fue destruido
      }
    }
    this.activeSelect.set(select);
  }

  /**
   * Registra el cierre de un selector.
   */
  registerClose(select: ClosableSelect): void {
    if (this.activeSelect() === select) {
      this.activeSelect.set(null);
    }
  }

  /**
   * Cierra cualquier selector activo en la aplicación.
   */
  closeAll(): void {
    const current = this.activeSelect();
    if (current) {
      try {
        current.close();
      } catch {
        // Ignorar
      }
      this.activeSelect.set(null);
    }
  }
}
