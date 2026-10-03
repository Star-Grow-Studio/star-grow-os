import { Injectable, computed, inject, signal } from '@angular/core';

import type { DashboardAnalytics, DashboardOverview, DashboardSummary } from '../models/dashboard.model';
import { DashboardApi } from './dashboard-api';

/** Estado de carga del panel. */
export type DashboardStatus = 'idle' | 'loading' | 'loaded' | 'error';

interface DashboardState {
  readonly status: DashboardStatus;
  readonly overview: DashboardOverview | null;
}

const INITIAL_STATE: DashboardState = { status: 'idle', overview: null };

/**
 * Estado del panel.
 *
 * Una responsabilidad: pedir el contenido del panel y exponerlo como señales de
 * sólo lectura. Las reglas de visibilidad y la presentación viven fuera, así que
 * este servicio no conoce roles ni módulos.
 *
 * Se provee en las rutas del panel: el estado se descarta al salir del área si
 * no hay caché compartida, evitando datos obsoletos entre visitas.
 */
@Injectable()
export class DashboardService {
  private readonly api = inject(DashboardApi);
  private readonly state = signal<DashboardState>(INITIAL_STATE);
  private inFlight = false;

  readonly status = computed(() => this.state().status);
  readonly loading = computed(() => this.state().status === 'loading');
  readonly failed = computed(() => this.state().status === 'error');
  readonly overview = computed(() => this.state().overview);
  readonly summary = computed<DashboardSummary | null>(
    () => this.state().overview?.summary ?? null,
  );
  /** Bloques analíticos de la sección inferior (nulos mientras no hay datos). */
  readonly analytics = computed<DashboardAnalytics | null>(
    () => this.state().overview?.analytics ?? null,
  );

  /**
   * Carga el panel. Las llamadas concurrentes se ignoran y, salvo que se fuerce,
   * no se repite la petición si ya hay datos.
   */
  load(options: { force?: boolean } = {}): void {
    const force = options.force ?? false;

    if (this.inFlight || (!force && this.state().status === 'loaded')) {
      return;
    }

    this.inFlight = true;
    this.state.update((state) => ({ ...state, status: 'loading' }));

    this.api.loadOverview().subscribe({
      next: (overview) => {
        this.state.set({ status: 'loaded', overview });
        this.inFlight = false;
      },
      error: () => {
        // El interceptor global ya ha informado del fallo.
        this.state.update((state) => ({ ...state, status: 'error' }));
        this.inFlight = false;
      },
    });
  }
}
