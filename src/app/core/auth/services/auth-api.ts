import type { Observable } from 'rxjs';

import type { AuthCredentials } from '@core/auth/models/auth-credentials.model';
import type { AuthSessionPayload, AuthTokens } from '@core/auth/models/session.model';
import type { User } from '@core/auth/models/user.model';

/**
 * Puerto de autenticación.
 *
 * Contrato previsto en la API:
 * - `POST /auth/login`
 * - `POST /auth/refresh`
 * - `POST /auth/logout`
 * - `GET  /auth/me`
 *
 * Implementaciones: `HttpAuthApi` (real) y `MockAuthApi` (desarrollo).
 */
export abstract class AuthApi {
  abstract login(credentials: AuthCredentials): Observable<AuthSessionPayload>;
  abstract refresh(refreshToken: string): Observable<AuthTokens>;
  abstract logout(): Observable<void>;
  abstract loadCurrentUser(): Observable<User>;
}
