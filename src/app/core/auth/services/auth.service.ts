import { Injectable, inject } from '@angular/core';
import { catchError, finalize, map, of, throwError, type Observable } from 'rxjs';

import { AuthApi } from '@core/auth/services/auth-api';
import { SessionService } from '@core/auth/services/session.service';
import type { AuthCredentials } from '@core/auth/models/auth-credentials.model';
import type { AuthTokens } from '@core/auth/models/session.model';
import type { User } from '@core/auth/models/user.model';
import { userMessageFor } from '@core/http/handlers/error-normalizer';
import { createAppError } from '@shared/models/app-error.model';

/**
 * Orquestador de autenticación.
 *
 * Traduce intenciones de la interfaz (login, logout, refresco) en llamadas al
 * puerto `AuthApi` y mantiene `SessionService` sincronizado. No guarda estado
 * propio: la sesión vive en `SessionService`.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(AuthApi);
  private readonly session = inject(SessionService);

  /** Usuario activo (o `null`). */
  readonly user = this.session.user;

  /** `true` si hay una sesión vigente. */
  readonly isAuthenticated = this.session.isAuthenticated;

  /** Inicia sesión y persiste la sesión resultante. */
  login(credentials: AuthCredentials): Observable<User> {
    return this.api.login(credentials).pipe(
      map((payload) => {
        const session = this.session.setSession(payload, { persistent: credentials.remember });

        return session.user;
      }),
    );
  }

  /**
   * Cierra la sesión.
   * Un fallo del endpoint nunca debe impedir el cierre local.
   */
  logout(): Observable<void> {
    return this.api.logout().pipe(
      catchError(() => of(undefined)),
      finalize(() => this.session.clear()),
    );
  }

  /** Renueva los tokens; si falla, invalida la sesión local. */
  refreshSession(): Observable<AuthTokens> {
    const refreshToken = this.session.refreshToken();

    if (!refreshToken) {
      return throwError(() => this.missingRefreshTokenError());
    }

    return this.api.refresh(refreshToken).pipe(
      map((tokens) => {
        this.session.updateTokens(tokens);

        return tokens;
      }),
      catchError((error: unknown) => {
        this.session.clear();

        return throwError(() => error);
      }),
    );
  }

  /** Recarga el perfil del usuario activo desde la API. */
  loadCurrentUser(): Observable<User> {
    return this.api.loadCurrentUser().pipe(
      map((user) => {
        this.session.patchUser(user);

        return user;
      }),
    );
  }

  private missingRefreshTokenError() {
    return createAppError({
      kind: 'unauthorized',
      userMessage: userMessageFor('unauthorized'),
      technicalMessage: 'No hay refresh token disponible en la sesión actual.',
    });
  }
}
