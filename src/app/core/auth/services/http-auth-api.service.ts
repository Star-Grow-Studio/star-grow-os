import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { forkJoin, map, of, switchMap, throwError, type Observable } from 'rxjs';

import { TwoFactorRequired } from '@core/auth/models/two-factor';
import { AuthApi } from '@core/auth/services/auth-api';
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
  LoginResponse,
  MeAccessResponse,
  MeResponse,
  ResetPasswordPayload,
  SelectContextPayload,
} from '@core/auth/models/session.model';
import type { User } from '@core/auth/models/user.model';
import { buildSessionContextSnapshot } from '@core/auth/utils/auth-mapper';
import { AppConfigService } from '@core/config/services/app-config.service';
import { API_ROUTES } from '@core/http/api-routes';
import { createHttpContext } from '@core/http/http-context.tokens';

/**
 * Implementación HTTP real del puerto de autenticación contra `api-stos`.
 *
 * Declara explícitamente el contexto de cada petición (`skipAuth`, `skipTenant`,
 * `silentError`) para coordinar correctamente la cadena de interceptores.
 */
@Injectable()
export class HttpAuthApi extends AuthApi {
  private readonly http = inject(HttpClient);
  private readonly config = inject(AppConfigService);

  override login(credentials: AuthCredentials): Observable<AuthSessionPayload> {
    return this.http
      .post<LoginResponse>(
        this.url(API_ROUTES.auth.login),
        {
          email: credentials.email.trim(),
          password: credentials.password,
        },
        { context: createHttpContext({ skipAuth: true, skipTenant: true }) },
      )
      .pipe(
        switchMap((loginRes) => {
          const { twoFactorChallenge } = loginRes as { twoFactorChallenge?: string };
          return twoFactorChallenge
            ? throwError(() => new TwoFactorRequired(twoFactorChallenge))
            : this.hydrateLoginResponse(loginRes);
        }),
      );
  }

  override loginWithCode(challenge: string, code: string): Observable<AuthSessionPayload> {
    return this.http
      .post<LoginResponse>(
        this.url(API_ROUTES.auth.loginWithCode),
        { challenge, code },
        { context: createHttpContext({ skipAuth: true, skipTenant: true, silentError: true }) },
      )
      .pipe(switchMap((loginRes) => this.hydrateLoginResponse(loginRes)));
  }

  override selectContext(payload: SelectContextPayload): Observable<AuthTokens> {
    return this.http.post<AuthTokens>(this.url(API_ROUTES.auth.selectContext), payload, {
      context: createHttpContext({ skipTenant: true }),
    });
  }

  override listContexts(): Observable<readonly ContextOption[]> {
    return this.http.get<readonly ContextOption[]>(this.url(API_ROUTES.auth.contexts), {
      context: createHttpContext({ skipTenant: true, silentError: true }),
    });
  }

  override refresh(refreshToken: string): Observable<AuthTokens> {
    return this.http.post<AuthTokens>(
      this.url(API_ROUTES.auth.refresh),
      { refreshToken },
      { context: createHttpContext({ skipAuth: true, skipTenant: true, silentError: true }) },
    );
  }

  override logout(): Observable<void> {
    return this.http.post<void>(
      this.url(API_ROUTES.auth.logout),
      {},
      { context: createHttpContext({ skipTenant: true, silentError: true, skipLoading: true }) },
    );
  }

  override loadCurrentUser(): Observable<User> {
    return this.loadSessionContext().pipe(map((snapshot) => snapshot.user));
  }

  override loadSessionContext(accessToken?: string): Observable<AuthSessionContextSnapshot> {
    const options = accessToken
      ? {
          headers: new HttpHeaders({ Authorization: `Bearer ${accessToken}` }),
          context: createHttpContext({ skipAuth: true, skipTenant: true, silentError: true }),
        }
      : {
          context: createHttpContext({ skipTenant: true, silentError: true }),
        };

    return this.http.get<MeResponse>(this.url(API_ROUTES.me.profile), options).pipe(
      switchMap((me) => {
        if (me.ctx === 'none' || me.mustChangePassword) {
          return of(buildSessionContextSnapshot(me, null));
        }

        return forkJoin({
          me: of(me),
          access: this.http.get<MeAccessResponse>(this.url(API_ROUTES.me.access), options),
        }).pipe(map(({ me: profile, access }) => buildSessionContextSnapshot(profile, access)));
      }),
    );
  }

  override changePassword(payload: ChangePasswordPayload): Observable<AuthTokens> {
    return this.http.post<AuthTokens>(this.url(API_ROUTES.auth.passwordChange), payload, {
      context: createHttpContext({ skipTenant: true }),
    });
  }

  override forgotPassword(payload: ForgotPasswordPayload): Observable<AuthMessageResponse> {
    return this.http.post<AuthMessageResponse>(this.url(API_ROUTES.auth.passwordForgot), payload, {
      context: createHttpContext({ skipAuth: true, skipTenant: true }),
    });
  }

  override resetPassword(payload: ResetPasswordPayload): Observable<AuthMessageResponse> {
    return this.http.post<AuthMessageResponse>(this.url(API_ROUTES.auth.passwordReset), payload, {
      context: createHttpContext({ skipAuth: true, skipTenant: true }),
    });
  }

  override previewInvitation(token: string): Observable<InvitationPreviewResponse> {
    const params = new HttpParams().set('token', token);
    return this.http.get<InvitationPreviewResponse>(this.url(API_ROUTES.auth.invitationPreview), {
      params,
      context: createHttpContext({ skipAuth: true, skipTenant: true, silentError: true }),
    });
  }

  override acceptInvitation(payload: AcceptInvitationPayload): Observable<AuthSessionPayload> {
    return this.http
      .post<LoginResponse>(this.url(API_ROUTES.auth.invitationAccept), payload, {
        context: createHttpContext({ skipAuth: true, skipTenant: true }),
      })
      .pipe(switchMap((loginRes) => this.hydrateLoginResponse(loginRes)));
  }

  override claimInvitation(token: string): Observable<ClaimInvitationResponse> {
    return this.http.post<ClaimInvitationResponse>(
      this.url(API_ROUTES.auth.invitationClaim),
      { token },
      { context: createHttpContext({ skipTenant: true }) },
    );
  }

  private hydrateLoginResponse(loginRes: LoginResponse): Observable<AuthSessionPayload> {
    return this.loadSessionContext(loginRes.accessToken).pipe(
      map((snapshot): AuthSessionPayload => ({
        user: snapshot.user,
        tokens: {
          accessToken: loginRes.accessToken,
          refreshToken: loginRes.refreshToken,
        },
        ctx: loginRes.active ? loginRes.active.type : snapshot.ctx,
        contexts: loginRes.contexts,
        activeContext: loginRes.active,
        mustChangePassword: loginRes.mustChangePassword,
        backendRole: snapshot.backendRole,
        tenant: snapshot.tenant,
        backendPermissions: snapshot.backendPermissions,
        backendModules: snapshot.backendModules,
      })),
    );
  }

  private url(path: string): string {
    return this.config.apiUrlFor(path);
  }
}
