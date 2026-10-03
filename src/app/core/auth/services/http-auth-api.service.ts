import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { AuthApi } from '@core/auth/services/auth-api';
import type { AuthCredentials } from '@core/auth/models/auth-credentials.model';
import type { AuthSessionPayload, AuthTokens } from '@core/auth/models/session.model';
import type { User } from '@core/auth/models/user.model';
import { AppConfigService } from '@core/config/services/app-config.service';
import { API_ROUTES } from '@core/http/api-routes';
import { createHttpContext } from '@core/http/http-context.tokens';

/**
 * Implementación HTTP real del puerto de autenticación.
 *
 * Declara explícitamente el contexto de cada petición (sin token, silenciosa…)
 * en lugar de inspeccionar URLs dentro de los interceptores.
 */
@Injectable()
export class HttpAuthApi extends AuthApi {
  private readonly http = inject(HttpClient);
  private readonly config = inject(AppConfigService);

  override login(credentials: AuthCredentials): Observable<AuthSessionPayload> {
    return this.http.post<AuthSessionPayload>(
      this.url(API_ROUTES.auth.login),
      credentials,
      { context: createHttpContext({ skipAuth: true }) },
    );
  }

  override refresh(refreshToken: string): Observable<AuthTokens> {
    return this.http.post<AuthTokens>(
      this.url(API_ROUTES.auth.refresh),
      { refreshToken },
      { context: createHttpContext({ skipAuth: true, silentError: true }) },
    );
  }

  override logout(): Observable<void> {
    return this.http.post<void>(
      this.url(API_ROUTES.auth.logout),
      {},
      { context: createHttpContext({ silentError: true }) },
    );
  }

  override loadCurrentUser(): Observable<User> {
    return this.http.get<User>(this.url(API_ROUTES.auth.me), {
      context: createHttpContext({ silentError: true }),
    });
  }

  private url(path: string): string {
    return this.config.apiUrlFor(path);
  }
}
