import { HttpClient, type HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { AppConfigService } from '@core/config/services/app-config.service';

import { createHttpContext, type HttpContextOptions } from './http-context.tokens';

type QueryValue = string | number | boolean;

/** Opciones comunes: parámetros, cabeceras y cómo deben tratar la petición los interceptores. */
export interface ApiRequestOptions extends HttpContextOptions {
  /** Los valores `undefined`, `null` o `''` no se envían. */
  readonly params?: Readonly<Record<string, QueryValue | readonly QueryValue[] | null | undefined>>;
  readonly headers?: HttpHeaders | Record<string, string>;
}

const ABSOLUTE_URL = /^https?:\/\//i;

/**
 * Cliente HTTP genérico para cualquier integración.
 *
 * - Ruta relativa (`/projects`) → API propia (`apiUrl`), con sesión y tenant.
 * - URL absoluta → servicio externo: nunca se le envían el token ni el tenant.
 *
 * Los errores llegan normalizados por los interceptores.
 */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(AppConfigService);

  get<T>(path: string, options?: ApiRequestOptions): Observable<T> {
    return this.request<T>('GET', path, undefined, options);
  }

  post<T>(path: string, body?: unknown, options?: ApiRequestOptions): Observable<T> {
    return this.request<T>('POST', path, body, options);
  }

  put<T>(path: string, body?: unknown, options?: ApiRequestOptions): Observable<T> {
    return this.request<T>('PUT', path, body, options);
  }

  patch<T>(path: string, body?: unknown, options?: ApiRequestOptions): Observable<T> {
    return this.request<T>('PATCH', path, body, options);
  }

  delete<T = void>(path: string, options?: ApiRequestOptions): Observable<T> {
    return this.request<T>('DELETE', path, undefined, options);
  }

  /** Descarga binaria (informes, adjuntos). */
  download(path: string, options?: ApiRequestOptions): Observable<Blob> {
    return this.http.get(this.resolve(path), { ...this.toHttpOptions(path, options), responseType: 'blob' });
  }

  /** URL absoluta de un recurso, para `<img>`, enlaces, etc. */
  resolve(path: string): string {
    return ABSOLUTE_URL.test(path) ? path : this.config.apiUrlFor(path);
  }

  private request<T>(
    method: string,
    path: string,
    body: unknown,
    options?: ApiRequestOptions,
  ): Observable<T> {
    return this.http.request<T>(method, this.resolve(path), {
      ...this.toHttpOptions(path, options),
      body,
    });
  }

  private toHttpOptions(path: string, options: ApiRequestOptions = {}) {
    const { params = {}, headers, ...context } = options;
    const external = ABSOLUTE_URL.test(path) && !path.startsWith(this.config.apiUrlFor('/'));

    return {
      headers,
      params: Object.fromEntries(
        Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''),
      ) as Record<string, QueryValue | readonly QueryValue[]>,
      context: createHttpContext(
        external ? { ...context, skipAuth: true, skipAuthRefresh: true, skipTenant: true } : context,
      ),
    };
  }
}
