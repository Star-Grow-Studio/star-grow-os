import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { AppConfigService } from '@core/config/services/app-config.service';
import { API_ROUTES } from '@core/http/api-routes';

import type {
  AssignableModule,
  CreatePlanInput,
  PlanModuleItemInput,
  PlatformPlan,
  UpdatePlanInput,
} from '../models/platform-plan.model';
import { PlansApi } from './plans-api';

/**
 * Implementación HTTP del puerto de planes contra `api-stos` (`/api/platform/plans`).
 */
@Injectable()
export class HttpPlansApi extends PlansApi {
  private readonly http = inject(HttpClient);
  private readonly config = inject(AppConfigService);

  override list(): Observable<readonly PlatformPlan[]> {
    return this.http.get<readonly PlatformPlan[]>(
      this.config.apiUrlFor(API_ROUTES.platform.plans),
    );
  }

  override get(id: string): Observable<PlatformPlan> {
    return this.http.get<PlatformPlan>(
      this.config.apiUrlFor(API_ROUTES.platform.plan(id)),
    );
  }

  override listAssignableModules(): Observable<readonly AssignableModule[]> {
    return this.http.get<readonly AssignableModule[]>(
      this.config.apiUrlFor(API_ROUTES.platform.modules),
    );
  }

  override create(input: CreatePlanInput): Observable<PlatformPlan> {
    return this.http.post<PlatformPlan>(
      this.config.apiUrlFor(API_ROUTES.platform.plans),
      input,
    );
  }

  override update(id: string, input: UpdatePlanInput): Observable<PlatformPlan> {
    return this.http.patch<PlatformPlan>(
      this.config.apiUrlFor(API_ROUTES.platform.plan(id)),
      input,
    );
  }

  override setModules(
    id: string,
    modules: readonly PlanModuleItemInput[],
    confirmRemoval?: boolean,
  ): Observable<PlatformPlan> {
    return this.http.put<PlatformPlan>(
      this.config.apiUrlFor(API_ROUTES.platform.planModules(id)),
      {
        modules,
        ...(confirmRemoval ? { confirmRemoval: true } : {}),
      },
    );
  }

  override activate(id: string): Observable<PlatformPlan> {
    return this.http.post<PlatformPlan>(
      this.config.apiUrlFor(API_ROUTES.platform.planActivate(id)),
      {},
    );
  }

  override deactivate(id: string): Observable<PlatformPlan> {
    return this.http.post<PlatformPlan>(
      this.config.apiUrlFor(API_ROUTES.platform.planDeactivate(id)),
      {},
    );
  }
}
