import type { Observable } from 'rxjs';

import type {
  AssignableModule,
  CreatePlanInput,
  PlanModuleItemInput,
  PlatformPlan,
  UpdatePlanInput,
} from '../models/platform-plan.model';

/**
 * Puerto de gestión comercial de planes y módulos asignables (`/platform/plans`).
 */
export abstract class PlansApi {
  abstract list(): Observable<readonly PlatformPlan[]>;
  abstract get(id: string): Observable<PlatformPlan>;
  abstract listAssignableModules(): Observable<readonly AssignableModule[]>;
  abstract create(input: CreatePlanInput): Observable<PlatformPlan>;
  abstract update(id: string, input: UpdatePlanInput): Observable<PlatformPlan>;
  abstract setModules(
    id: string,
    modules: readonly PlanModuleItemInput[],
    confirmRemoval?: boolean,
  ): Observable<PlatformPlan>;
  abstract activate(id: string): Observable<PlatformPlan>;
  abstract deactivate(id: string): Observable<PlatformPlan>;
}
