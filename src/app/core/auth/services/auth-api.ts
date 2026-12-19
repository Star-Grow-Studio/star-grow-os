import { throwError, type Observable } from 'rxjs';

import type { AuthCredentials } from '@core/auth/models/auth-credentials.model';
import type {
  AcceptInvitationPayload,
  AuthMessageResponse,
  AuthSessionContextSnapshot,
  AuthSessionPayload,
  AuthTokens,
  ChangePasswordPayload,
  ClaimInvitationResponse,
  ContextOption,
  ForgotPasswordPayload,
  InvitationPreviewResponse,
  ResetPasswordPayload,
  SelectContextPayload,
} from '@core/auth/models/session.model';
import type { User } from '@core/auth/models/user.model';

/**
 * Puerto de autenticación.
 *
 * Contratos de `api-stos`:
 * - `POST /auth/login`
 * - `POST /auth/select-context`
 * - `GET  /auth/contexts`
 * - `POST /auth/refresh`
 * - `POST /auth/logout`
 * - `POST /auth/password/change`
 * - `POST /auth/password/forgot`
 * - `POST /auth/password/reset`
 * - `GET  /auth/invitations/preview`
 * - `POST /auth/invitations/accept`
 * - `POST /auth/invitations/claim`
 * - `GET  /me`
 * - `GET  /me/access`
 *
 * Implementaciones: `HttpAuthApi` (real) y `MockAuthApi` (desarrollo).
 */
export abstract class AuthApi {
  abstract login(credentials: AuthCredentials): Observable<AuthSessionPayload>;
  /** Segundo paso, para cuentas con verificación en dos pasos. */
  loginWithCode(_challenge: string, _code: string): Observable<AuthSessionPayload> {
    return throwError(() => new Error('Sin verificación en dos pasos'));
  }

  abstract selectContext(payload: SelectContextPayload): Observable<AuthTokens>;
  abstract listContexts(): Observable<readonly ContextOption[]>;
  abstract refresh(refreshToken: string): Observable<AuthTokens>;
  abstract logout(): Observable<void>;
  abstract loadCurrentUser(): Observable<User>;
  abstract loadSessionContext(accessToken?: string): Observable<AuthSessionContextSnapshot>;
  abstract changePassword(payload: ChangePasswordPayload): Observable<AuthTokens>;
  abstract forgotPassword(payload: ForgotPasswordPayload): Observable<AuthMessageResponse>;
  abstract resetPassword(payload: ResetPasswordPayload): Observable<AuthMessageResponse>;
  abstract previewInvitation(token: string): Observable<InvitationPreviewResponse>;
  abstract acceptInvitation(payload: AcceptInvitationPayload): Observable<AuthSessionPayload>;
  abstract claimInvitation(token: string): Observable<ClaimInvitationResponse>;
}
