import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { AppConfigService } from '@core/config/services/app-config.service';
import { API_ROUTES } from '@core/http/api-routes';

import type { DashboardOverview } from '../models/dashboard.model';
import { DashboardApi } from './dashboard-api';

/** Implementación HTTP del panel (API NestJS). */
@Injectable()
export class HttpDashboardApi extends DashboardApi {
  private readonly http = inject(HttpClient);
  private readonly config = inject(AppConfigService);

  override loadOverview(): Observable<DashboardOverview> {
    return this.http.get<DashboardOverview>(this.config.apiUrlFor(API_ROUTES.dashboard.overview));
  }
}
