import { Injectable } from '@angular/core';
import { delay, of, type Observable } from 'rxjs';

import type {
  DashboardAnalytics,
  DashboardAssignment,
  DashboardNotification,
  DashboardOverview,
  DashboardProject,
  DashboardProjectStatusCounts,
  ProductivityPoint,
} from '../models/dashboard.model';
import { DashboardApi } from './dashboard-api';

/** Latencia simulada de red (ms). */
const MOCK_LATENCY_MS = 320;

const MILLISECONDS_PER_MINUTE = 60_000;
const MINUTES_PER_HOUR = 60;

/** Minutos transcurridos desde cada aviso reciente. */
const NOTIFICATION_MINUTES_AGO = [18, 42, 96, 150, 205] as const;

/** Horas transcurridas desde cada asignación listada. */
const ASSIGNMENT_HOURS_AGO = [2, 3, 5] as const;

/** Productividad del equipo durante la semana (un punto por día). */
const MOCK_PRODUCTIVITY: readonly ProductivityPoint[] = [
  { label: 'Lun', value: 12000 },
  { label: 'Mar', value: 8900 },
  { label: 'Mié', value: 7500 },
  { label: 'Jue', value: 6200 },
  { label: 'Vie', value: 4850 },
  { label: 'Sáb', value: 980 },
  { label: 'Dom', value: 200 },
];

/** Reparto del portafolio por estado. */
const MOCK_PROJECT_STATUS: DashboardProjectStatusCounts = {
  completed: 3,
  inProgress: 1,
  notStarted: 0,
  cancelled: 0,
};

/** Proyectos del portafolio: los últimos en moverse encabezan la lista. */
const MOCK_PROJECTS: readonly DashboardProject[] = [
  { id: 'p-1', name: 'Conjunto Residencial Nuvolí 53', status: 'in_progress' },
  { id: 'p-2', name: 'CC Portal Del Prado', status: 'in_progress' },
  { id: 'p-3', name: 'Torre Empresarial', status: 'completed' },
  { id: 'p-4', name: 'Teatro Amira de la Rosa', status: 'in_progress' },
  { id: 'p-5', name: 'Hospital Barranquilla', status: 'in_progress' },
];

/** Asignaciones del equipo, sin la fecha (se calcula respecto a `now`). */
const MOCK_ASSIGNMENTS: readonly Omit<DashboardAssignment, 'scheduledAt'>[] = [
  {
    id: 'a-1',
    projectName: 'Conjunto Residencial Nuvolí 53',
    activity: 'Limpieza área común',
    employee: 'Carlos Pérez',
    status: 'in_progress',
  },
  {
    id: 'a-2',
    projectName: 'CC Portal Del Prado',
    activity: 'Mantenimiento zona 3',
    employee: 'Laura Gómez',
    status: 'in_progress',
  },
  {
    id: 'a-3',
    projectName: 'Torre Empresarial',
    activity: 'Revisión de acabados',
    employee: 'Andrés Ruiz',
    status: 'completed',
  },
];

/** Avisos recientes, sin el momento (se calcula respecto a `now`). */
const MOCK_NOTIFICATIONS: readonly Omit<DashboardNotification, 'occurredAt'>[] = [
  {
    id: 'n-1',
    title: 'Asignación completada',
    detail: 'Carlos Pérez · Nuvolí 53',
    tone: 'success',
    icon: 'check-circle',
    unread: true,
  },
  {
    id: 'n-2',
    title: 'Asignación completada',
    detail: 'Carlos Pérez · Nuvolí 53',
    tone: 'success',
    icon: 'check-circle',
    unread: true,
  },
  {
    id: 'n-3',
    title: 'Asignación completada',
    detail: 'Laura Gómez · CC Portal Del Prado',
    tone: 'success',
    icon: 'check-circle',
  },
  {
    id: 'n-4',
    title: 'Evidencia aprobada',
    detail: 'Andrés Ruiz · Torre Empresarial',
    tone: 'info',
    icon: 'image',
  },
  {
    id: 'n-5',
    title: 'Asignación completada',
    detail: 'Laura Gómez · CC Portal Del Prado',
    tone: 'success',
    icon: 'check-circle',
  },
];

/**
 * Panel simulado.
 *
 * Sólo se usa con `useMockBackend` activo (desarrollo y demostración). No conoce
 * tenants concretos: los datos son un ejemplo del tenant ficticio, con los
 * rótulos y el reparto que tendrá el panel real. Los momentos se calculan
 * respecto a `now` (ver `createMockOverview`) para que el panel no se vea
 * «congelado» en una fecha pasada.
 */
@Injectable()
export class MockDashboardApi extends DashboardApi {
  override loadOverview(): Observable<DashboardOverview> {
    return of(createMockOverview()).pipe(delay(MOCK_LATENCY_MS));
  }
}

/** Contenido del panel con datos de ejemplo, fechados respecto a `now`. */
export function createMockOverview(now: Date = new Date()): DashboardOverview {
  return {
    scope: 'tenant',
    period: { from: minutesBefore(now, 7 * 24 * 60).toISOString().slice(0, 10), to: now.toISOString().slice(0, 10) },
    options: {
      projects: MOCK_PROJECTS.map(({ id, name }) => ({ id, label: name })),
      employees: [],
      activities: [],
    },
    summary: {
      completedProjects: 3,
      overdueAssignments: 0,
      openRequests: 0,
      readyReports: 0,
      activeProjects: 5,
      pendingAssignments: 20,
      runningAssignments: 4,
      completedAssignments: 4,
      activeCollaborators: 12,
      pendingEvidence: 3,
    },
    analytics: {
      productivity: { points: MOCK_PRODUCTIVITY },
      projectStatus: MOCK_PROJECT_STATUS,
      recentProjects: MOCK_PROJECTS,
      recentAssignments: MOCK_ASSIGNMENTS.map((assignment, index) => ({
        ...assignment,
        scheduledAt: hoursBefore(now, ASSIGNMENT_HOURS_AGO[index]).toISOString(),
      })),
      recentNotifications: MOCK_NOTIFICATIONS.map((notification, index) => ({
        ...notification,
        occurredAt: minutesBefore(now, NOTIFICATION_MINUTES_AGO[index]).toISOString(),
      })),
    },
    updatedAt: now.toISOString(),
  };
}

/** Momento situado el número de horas indicado antes de `now`. */
function hoursBefore(now: Date, hours: number): Date {
  return new Date(now.getTime() - hours * MINUTES_PER_HOUR * MILLISECONDS_PER_MINUTE);
}

/** Momento situado el número de minutos indicado antes de `now`. */
function minutesBefore(now: Date, minutes: number): Date {
  return new Date(now.getTime() - minutes * MILLISECONDS_PER_MINUTE);
}

