import { Injectable, computed, inject, signal } from '@angular/core';
import type { Subscription } from 'rxjs';

import type { DashboardAnalytics, DashboardOverview, DashboardQuery, DashboardSummary } from '../models/dashboard.model';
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
  private request: Subscription | null = null;
  private query: DashboardQuery = {};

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
   * Carga el panel. Salvo que se fuerce, no se repite si ya hay datos o hay una
   * consulta en vuelo. Una consulta forzada reemplaza a la anterior, para que
   * nunca gane la respuesta de unos filtros que ya no se ven.
   */
  load(options: { force?: boolean; query?: DashboardQuery } = {}): void {
    if (!options.force && (this.request || this.state().status === 'loaded')) {
      return;
    }

    this.query = options.query ?? this.query;
    this.request?.unsubscribe();
    this.state.update((state) => ({ ...state, status: 'loading' }));

    let settled = false;
    const request = this.api.loadOverview(this.query).subscribe({
      next: (overview) => {
        settled = true;
        this.request = null;
        this.state.set({ status: 'loaded', overview });
      },
      error: () => {
        // El interceptor global ya ha informado del fallo.
        settled = true;
        this.request = null;
        this.state.update((state) => ({ ...state, status: 'error' }));
      },
    });
    this.request = settled ? null : request;
  }
}
