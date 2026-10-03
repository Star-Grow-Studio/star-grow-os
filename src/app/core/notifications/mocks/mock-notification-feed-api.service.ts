import { Injectable } from '@angular/core';
import { delay, of, type Observable } from 'rxjs';

import type { NotificationFeedItem } from '@core/notifications/models/notification-feed.model';
import { NotificationFeedApi } from '@core/notifications/services/notification-feed-api';

/** Latencia simulada de red (ms). */
const MOCK_LATENCY_MS = 260;

/** Minutos transcurridos desde cada hecho (índice = orden del feed). */
const MINUTES_AGO = [3, 26, 95, 260, 1_500, 3_100] as const;

/**
 * ============================================================
 * IMPLEMENTACIÓN SIMULADA · SÓLO DESARROLLO (`useMockBackend`)
 * ============================================================
 *
 * Contiene ejemplos neutros del dominio (proyectos, asignaciones, evidencias)
 * para poder validar la campana del navbar sin backend. No describe ninguna
 * empresa real y se sustituye por `HttpNotificationFeedApi` en producción.
 */
@Injectable()
export class MockNotificationFeedApi extends NotificationFeedApi {
  private items: NotificationFeedItem[] = createMockNotificationFeed();

  override list(): Observable<readonly NotificationFeedItem[]> {
    return of([...this.items]).pipe(delay(MOCK_LATENCY_MS));
  }

  override markAsRead(id: string): Observable<void> {
    this.items = this.items.map((item) => (item.id === id ? { ...item, read: true } : item));

    return of(undefined).pipe(delay(MOCK_LATENCY_MS));
  }

  override markAllAsRead(): Observable<void> {
    this.items = this.items.map((item) => ({ ...item, read: true }));

    return of(undefined).pipe(delay(MOCK_LATENCY_MS));
  }
}

/** Plantilla del feed simulado, con marcas de tiempo relativas al momento de uso. */
const MOCK_FEED_TEMPLATE: readonly Omit<NotificationFeedItem, 'occurredAt'>[] = [
  {
    id: 'n-1',
    title: 'Asignación completada',
    description: 'Mantenimiento preventivo · finalizada con evidencia adjunta',
    tone: 'success',
    read: false,
    route: '/app/assignments',
  },
  {
    id: 'n-2',
    title: 'Evidencia pendiente de revisión',
    description: 'Se subió una evidencia nueva a una asignación en curso',
    tone: 'warning',
    read: false,
    route: '/app/evidence',
  },
  {
    id: 'n-3',
    title: 'Productividad a la baja',
    description: 'El avance de la semana está por debajo del objetivo del proyecto',
    tone: 'danger',
    read: false,
    route: '/app/reports',
  },
  {
    id: 'n-4',
    title: 'Informe mensual generado',
    description: 'Ya puedes consultar el informe del periodo anterior',
    tone: 'info',
    read: true,
    route: '/app/reports',
  },
  {
    id: 'n-5',
    title: 'Nuevo colaborador incorporado',
    description: 'Se añadió un colaborador al equipo de operación',
    tone: 'info',
    read: true,
    route: '/app/employees',
  },
  {
    id: 'n-6',
    title: 'Proyecto creado',
    description: 'Un proyecto nuevo quedó disponible para asignaciones',
    tone: 'info',
    read: true,
    route: '/app/projects',
  },
];

/** Construye el feed simulado con marcas de tiempo recientes. */
export function createMockNotificationFeed(now: Date = new Date()): NotificationFeedItem[] {
  return MOCK_FEED_TEMPLATE.map((item, index) => ({
    ...item,
    occurredAt: new Date(
      now.getTime() - (MINUTES_AGO[index] ?? 0) * MILLISECONDS_PER_MINUTE,
    ).toISOString(),
  }));
}

const MILLISECONDS_PER_MINUTE = 60_000;
