import type { Observable } from 'rxjs';

import type { DashboardOverview, DashboardQuery } from '../models/dashboard.model';

/**
 * Puerto de datos del panel.
 *
 * Vive en la feature (sólo la consume el panel) y la elección de implementación
 * se centraliza en `dashboard.providers.ts`, igual que en el resto del
 * proyecto.
 *
 * Contrato previsto en la API NestJS:
 * - `GET /dashboard` → resumen operativo y bloques analíticos del tenant activo:
 *   productividad del equipo, estado del portafolio, proyectos y asignaciones
 *   recientes y avisos.
 */
export abstract class DashboardApi {
  abstract loadOverview(query?: DashboardQuery): Observable<DashboardOverview>;
}
