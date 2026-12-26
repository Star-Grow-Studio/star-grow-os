import { Injectable, inject } from '@angular/core';
import { map, type Observable } from 'rxjs';

import { ApiService } from '@core/http/api.service';

import type {
  ProjectPortalConfig,
  PublicRequestSummary,
  RequestActivity,
  RequestAttachment,
  RequestCategory,
  RequestProgress,
} from '../models/request.model';
import { REQUEST_CATEGORY_LABELS } from '../models/request.model';

export interface PublicTrackingResult {
  readonly tenantSlug: string;
  /** Solo con el enlace privado y mientras la solicitud siga abierta. */
  readonly canObserve: boolean;
  /** `null` si aún no hay un trabajo asignado. */
  readonly progress: RequestProgress | null;
  readonly request: {
    readonly radicado: string;
    readonly projectName: string;
    readonly requesterName: string;
    readonly spaceLocation: string;
    readonly category: RequestCategory;
    readonly categoryLabel: string;
    readonly description: string;
    readonly status: string;
    readonly createdAt: string;
    readonly resolvedAt?: string;
    readonly resolutionDescription?: string;
    readonly attachments: readonly RequestAttachment[];
  };
  readonly publicActivities: readonly RequestActivity[];
}

/** El portal es anónimo: nunca se envían la sesión ni el tenant de quien esté conectado. */
const PUBLIC = { silentError: true, skipAuth: true, skipAuthRefresh: true, skipTenant: true } as const;
const portal = (slug: string, suffix = '') => `/public/portals/${encodeURIComponent(slug)}${suffix}`;

@Injectable({ providedIn: 'root' })
export class PublicRequestsService {
  private readonly api = inject(ApiService);

  getPortalConfig(slug: string): Observable<ProjectPortalConfig> {
    return this.api
      .get<ProjectPortalConfig>(portal(slug), PUBLIC)
      .pipe(map((c) => ({ ...c, welcomeTitle: c.welcomeTitle ?? `Portal de Novedades · ${c.projectName}` })));
  }

  submitRequest(slug: string, body: FormData): Observable<{ radicado: string; trackingToken: string }> {
    return this.api.post(portal(slug, '/requests'), body, PUBLIC);
  }

  requestVerificationCode(slug: string, email: string): Observable<{ message: string }> {
    return this.api.post(portal(slug, '/lookup-code'), { email }, PUBLIC);
  }

  verifyAndLookupRequests(slug: string, email: string, code: string): Observable<PublicRequestSummary[]> {
    return this.api
      .post<PublicRequestSummary[]>(portal(slug, '/lookup'), { email, code }, PUBLIC)
      .pipe(map((list) => list.map((r) => ({ ...r, categoryLabel: REQUEST_CATEGORY_LABELS[r.category] }))));
  }

  /** Avisa que la solicitud cambió; los datos se vuelven a pedir. */
  changes(query: string): Observable<{ type: string }> {
    return this.api.events(`/public/tracking/${encodeURIComponent(query.trim())}/stream`, PUBLIC);
  }

  sendObservation(token: string, content: string, photos: readonly File[]): Observable<{ id: string }> {
    const body = new FormData();
    if (content) body.append('content', content);
    for (const photo of photos) body.append('files', photo);
    return this.api.post(`/public/tracking/${encodeURIComponent(token.trim())}/observations`, body, PUBLIC);
  }

  getTrackingData(query: string): Observable<PublicTrackingResult> {
    return this.api
      .get<PublicTrackingResult>(`/public/tracking/${encodeURIComponent(query.trim())}`, PUBLIC)
      .pipe(
        map(({ request, publicActivities, ...rest }) => ({
          ...rest,
          request: {
            ...request,
            categoryLabel: REQUEST_CATEGORY_LABELS[request.category],
            attachments: this.withUrls(request.attachments),
          },
          publicActivities: publicActivities.map((a) => ({ ...a, attachments: this.withUrls(a.attachments) })),
        })),
      );
  }

  /** Los archivos llegan con URL relativa a la API. */
  private withUrls(files: readonly RequestAttachment[] = []): readonly RequestAttachment[] {
    return files.map((f) => ({ ...f, url: this.api.resolve(`/${f.url}`) }));
  }
}
