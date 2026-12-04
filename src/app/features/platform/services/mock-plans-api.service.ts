import { Injectable } from '@angular/core';
import { delay, of, throwError, type Observable } from 'rxjs';

import {
  BYTES_PER_GB,
  type AssignableModule,
  type CreatePlanInput,
  type PlanModuleItemInput,
  type PlatformPlan,
  type UpdatePlanInput,
} from '../models/platform-plan.model';
import { PlansApi } from './plans-api';

const MOCK_LATENCY_MS = 120;

const MOCK_MODULES: readonly AssignableModule[] = [
  { code: 'sales', name: 'Ventas', description: 'Facturación y control comercial' },
  { code: 'inventory', name: 'Inventario', description: 'Control de existencias y stock' },
];

const INITIAL_PLANS: readonly PlatformPlan[] = [
  {
    id: 'plan-basic',
    code: 'basic',
    name: 'Básico',
    maxUsers: 25,
    maxProjects: 50,
    storageLimitBytes: 20 * BYTES_PER_GB,
    isActive: true,
    modules: [{ code: 'sales', name: 'Ventas', configuration: {} }],
    tenantsCount: 1,
    createdAt: '2026-01-10T10:00:00.000Z',
    updatedAt: '2026-01-10T10:00:00.000Z',
  },
  {
    id: 'plan-professional',
    code: 'professional',
    name: 'Profesional',
    maxUsers: 100,
    maxProjects: 500,
    storageLimitBytes: 100 * BYTES_PER_GB,
    isActive: true,
    modules: [
      { code: 'sales', name: 'Ventas', configuration: {} },
      { code: 'inventory', name: 'Inventario', configuration: {} },
    ],
    tenantsCount: 2,
    createdAt: '2026-01-10T10:00:00.000Z',
    updatedAt: '2026-01-10T10:00:00.000Z',
  },
];

/**
 * Implementación en memoria del puerto de planes para pruebas/desarrollo offline.
 */
@Injectable()
export class MockPlansApi extends PlansApi {
  private plans: PlatformPlan[] = [...INITIAL_PLANS];

  override list(): Observable<readonly PlatformPlan[]> {
    return of([...this.plans]).pipe(delay(MOCK_LATENCY_MS));
  }

  override get(id: string): Observable<PlatformPlan> {
    const found = this.plans.find((plan) => plan.id === id);

    if (!found) {
      return throwError(() => new Error('Plan no encontrado.'));
    }

    return of(found).pipe(delay(MOCK_LATENCY_MS));
  }

  override listAssignableModules(): Observable<readonly AssignableModule[]> {
    return of(MOCK_MODULES).pipe(delay(MOCK_LATENCY_MS));
  }

  override create(input: CreatePlanInput): Observable<PlatformPlan> {
    if (this.plans.some((plan) => plan.code === input.code)) {
      return throwError(() => new Error('Ya existe un plan con ese código.'));
    }

    const now = new Date().toISOString();
    const created: PlatformPlan = {
      id: `plan-${Date.now()}`,
      code: input.code,
      name: input.name,
      maxUsers: input.maxUsers,
      maxProjects: input.maxProjects,
      storageLimitBytes: input.storageLimitBytes,
      isActive: true,
      modules: resolveModuleRefs(input.modules),
      tenantsCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    this.plans = [...this.plans, created];

    return of(created).pipe(delay(MOCK_LATENCY_MS));
  }

  override update(id: string, input: UpdatePlanInput): Observable<PlatformPlan> {
    const existing = this.plans.find((plan) => plan.id === id);

    if (!existing) {
      return throwError(() => new Error('Plan no encontrado.'));
    }

    const updated: PlatformPlan = {
      ...existing,
      ...input,
      updatedAt: new Date().toISOString(),
    };

    this.plans = this.plans.map((plan) => (plan.id === id ? updated : plan));

    return of(updated).pipe(delay(MOCK_LATENCY_MS));
  }

  override setModules(
    id: string,
    modules: readonly PlanModuleItemInput[],
  ): Observable<PlatformPlan> {
    const existing = this.plans.find((plan) => plan.id === id);

    if (!existing) {
      return throwError(() => new Error('Plan no encontrado.'));
    }

    const updated: PlatformPlan = {
      ...existing,
      modules: resolveModuleRefs(modules),
      updatedAt: new Date().toISOString(),
    };

    this.plans = this.plans.map((plan) => (plan.id === id ? updated : plan));

    return of(updated).pipe(delay(MOCK_LATENCY_MS));
  }

  override activate(id: string): Observable<PlatformPlan> {
    return this.toggleActive(id, true);
  }

  override deactivate(id: string): Observable<PlatformPlan> {
    const existing = this.plans.find((plan) => plan.id === id);

    if (existing && existing.tenantsCount > 0) {
      return throwError(() => new Error('El plan tiene empresas activas asignadas.'));
    }

    return this.toggleActive(id, false);
  }

  private toggleActive(id: string, isActive: boolean): Observable<PlatformPlan> {
    const existing = this.plans.find((plan) => plan.id === id);

    if (!existing) {
      return throwError(() => new Error('Plan no encontrado.'));
    }

    const updated: PlatformPlan = {
      ...existing,
      isActive,
      updatedAt: new Date().toISOString(),
    };

    this.plans = this.plans.map((plan) => (plan.id === id ? updated : plan));

    return of(updated).pipe(delay(MOCK_LATENCY_MS));
  }
}

function resolveModuleRefs(items: readonly PlanModuleItemInput[]) {
  return items.map((item) => ({
    code: item.code,
    name: MOCK_MODULES.find((mod) => mod.code === item.code)?.name ?? item.code,
    configuration: item.configuration ?? {},
  }));
}
