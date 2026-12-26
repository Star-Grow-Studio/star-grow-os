import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import {
  catchError,
  defer,
  finalize,
  firstValueFrom,
  from,
  map,
  of,
  shareReplay,
  switchMap,
  tap,
  throwError,
  type Observable,
} from 'rxjs';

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
import { AuthApi } from '@core/auth/services/auth-api';
import { SessionService } from '@core/auth/services/session.service';
import { isTokenExpiringSoon } from '@core/auth/utils/auth-mapper';
import { AppConfigService } from '@core/config/services/app-config.service';
import { userMessageFor } from '@core/http/handlers/error-normalizer';
import { SplashService } from '@core/loading/services/splash.service';
import { TenantService } from '@core/tenant/services/tenant.service';
import { createAppError, isAppError } from '@shared/models/app-error.model';

/** Cuánto espera el arranque a que se renueve la sesión. */
const BOOT_PATIENCE_MS = 8_000;

/**
 * Orquestador de autenticación.
 *
 * Traduce intenciones de la interfaz (login, selección de contexto, refresco
 * en vuelo único, cambio/recuperación de contraseña, logout) en llamadas al
 * puerto `AuthApi` y mantiene `SessionService` y `TenantService` sincronizados.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(AuthApi);
  private readonly session = inject(SessionService);
  private readonly config = inject(AppConfigService);
  private readonly tenantService = inject(TenantService, { optional: true });
  private readonly splash = inject(SplashService, { optional: true });

  private readonly document = inject(DOCUMENT);

  private refreshInFlight$: Observable<AuthTokens> | null = null;

  /** Usuario activo (o `null`). */
  readonly user = this.session.user;

  /** `true` si hay una sesión vigente. */
  readonly isAuthenticated = this.session.isAuthenticated;

  /**
   * Restaura la sesión persistida al arrancar la app.
   * Si hay `refreshToken` y el access token expiró (o está por expirar), renueva
   * y recarga `/me` + `/me/access` antes de activar las rutas.
   */
  async initializeSession(): Promise<void> {
    // Con señal débil no se retiene el arranque: se abre con la sesión guardada y la
    // renovación sigue su curso (cancelarla perdería el refresh token de un solo uso).
    const patience = new Promise<void>((resolve) => setTimeout(resolve, BOOT_PATIENCE_MS));
    await Promise.race([this.renewSession(), patience]);
  }

  private async renewSession(): Promise<void> {
    this.session.restore();

    if (this.config.useMockAuth || !this.session.isAuthenticated()) {
      return;
    }

    const accessToken = this.session.accessToken();
    const refreshToken = this.session.refreshToken();

    try {
      if ((!accessToken || isTokenExpiringSoon(accessToken)) && refreshToken) {
        await firstValueFrom(this.refreshOnce());
      }

      if (this.session.accessToken()) {
        await firstValueFrom(this.loadSessionContext());
        if (this.session.contexts().length === 0) {
          await firstValueFrom(this.loadContexts());
        }
      }
    } catch (error) {
      // Si el token ya no es válido (401/403), limpiar la sesión; si es un fallo
      // transitorio de red, conservar la sesión restaurada sin bloquear el arranque.
      if (isAppError(error) && (error.kind === 'unauthorized' || error.kind === 'forbidden')) {
        this.session.clear();
        this.tenantService?.clearTenant();
      }
    }
  }

  /** Inicia sesión y persiste la sesión resultante (incluyendo `contexts` y `activeContext`). */
  login(credentials: AuthCredentials): Observable<AuthSessionPayload> {
    return this.api.login(credentials).pipe(tap((payload) => this.startSession(payload, credentials.remember)));
  }

  loginWithCode(challenge: string, code: string, remember?: boolean): Observable<AuthSessionPayload> {
    return this.api.loginWithCode(challenge, code).pipe(tap((payload) => this.startSession(payload, remember)));
  }

  private startSession(payload: AuthSessionPayload, persistent?: boolean): void {
    this.tenantService?.clearTenant();
    this.tenantService?.setBackendTenant?.(payload.tenant ?? null);
    this.session.setSession(payload, { persistent: persistent! });
  }

  /**
   * Selecciona o cambia el contexto activo (`platform` o un `tenant`).
   * Limpia la caché del tenant y permisos previos y carga `/me` + `/me/access`.
   */
  selectContext(option: ContextOption): Observable<AuthSessionContextSnapshot> {
    const payload: SelectContextPayload =
      option.type === 'platform'
        ? { type: 'platform' }
        : { type: 'tenant', tenantId: option.tenantId };

    return this.api.selectContext(payload).pipe(
      switchMap((tokens) => {
        this.tenantService?.clearTenant();
        this.session.clearAccess();
        this.session.updateTokens(tokens);

        return this.api.loadSessionContext().pipe(
          tap((snapshot) => {
            this.tenantService?.setBackendTenant?.(snapshot.tenant);
            this.session.applyContextSnapshot(snapshot, option);
          }),
        );
      }),
    );
  }

  /**
   * Cierra la sesión en el backend (si hay token) y limpia estado local y de tenant.
   * Muestra el splash screen de cierre de sesión y nunca impide el cierre local si falla la red.
   */
  logout(): Observable<void> {
    const startedAt = Date.now();
    this.splash?.show('Cerrando sesión…');

    const hasToken = Boolean(this.session.accessToken());
    const remoteLogout$ = hasToken ? this.api.logout() : of(undefined);

    return remoteLogout$.pipe(
      catchError(() => of(undefined)),
      finalize(() => {
        this.session.clear();
        this.tenantService?.clearTenant();
        const remaining = Math.max(0, 480 - (Date.now() - startedAt));
        this.splash?.hideAfter(remaining);
      }),
    );
  }

  /**
   * Renovación en vuelo único (`single-flight`).
   * Garantiza que múltiples peticiones 401 concurrentes compartan un único
   * `POST /auth/refresh` para evitar la detección de robo por rotación de token.
   */
  refreshOnce(): Observable<AuthTokens> {
    if (!this.refreshInFlight$) {
      this.refreshInFlight$ = this.refreshSession().pipe(
        finalize(() => {
          this.refreshInFlight$ = null;
        }),
        shareReplay(1),
      );
    }

    return this.refreshInFlight$;
  }

  /**
   * Renueva los tokens. El refresh token es de un solo uso, así que las pestañas
   * se turnan y aprovechan el que otra ya haya renovado: reutilizar uno viejo
   * haría que el servidor cierre todas las sesiones.
   *
   * La sesión local solo se descarta si el servidor la rechaza; un corte de red
   * o un reinicio del servidor no sacan al usuario.
   */
  refreshSession(): Observable<AuthTokens> {
    return inTurn('sgo-auth-refresh', () => this.renewTokens());
  }

  private renewTokens(): Observable<AuthTokens> {
    const stored = this.session.syncFromStorage();

    if (stored === 'switched') {
      // Otra pestaña cambió de usuario o empresa: se recarga para no mezclar datos.
      this.document.defaultView?.location.reload();
      return throwError(() => this.missingRefreshTokenError());
    }

    const refreshToken = stored === 'gone' ? null : this.session.refreshToken();

    if (!refreshToken) {
      this.endSession();
      return throwError(() => this.missingRefreshTokenError());
    }

    const accessToken = this.session.accessToken();
    if (stored === 'rotated' && accessToken && !isTokenExpiringSoon(accessToken)) {
      return of({ accessToken, refreshToken });
    }

    return this.api.refresh(refreshToken).pipe(
      map((tokens) => {
        this.session.updateTokens(tokens);

        return tokens;
      }),
      catchError((error: unknown) => {
        if (isAppError(error) && (error.kind === 'unauthorized' || error.kind === 'forbidden')) {
          this.endSession();
        }

        return throwError(() => error);
      }),
    );
  }

  private endSession(): void {
    this.session.clear();
    this.tenantService?.clearTenant();
  }

  /** Recarga el perfil del usuario activo desde la API. */
  loadCurrentUser(): Observable<User> {
    return this.loadSessionContext().pipe(map((snapshot) => snapshot.user));
  }

  /** Recarga `/me` y `/me/access` (si el contexto y la contraseña lo permiten). */
  loadSessionContext(): Observable<AuthSessionContextSnapshot> {
    return this.api.loadSessionContext().pipe(
      tap((snapshot) => {
        this.tenantService?.setBackendTenant?.(snapshot.tenant);
        this.session.applyContextSnapshot(snapshot);
      }),
    );
  }

  /** Recarga la lista de contextos disponibles desde `GET /auth/contexts`. */
  loadContexts(): Observable<readonly ContextOption[]> {
    return this.api.listContexts().pipe(
      tap((contexts) => {
        this.session.setContexts(contexts);
      }),
    );
  }

  /** Cambia la contraseña de la sesión actual (obligatoria o voluntaria) y actualiza tokens. */
  changePassword(payload: ChangePasswordPayload): Observable<AuthSessionContextSnapshot> {
    return this.api.changePassword(payload).pipe(
      switchMap((tokens) => {
        this.session.updateTokens(tokens);

        return this.loadSessionContext();
      }),
    );
  }

  /** Solicita código OTP de recuperación de contraseña por email. */
  forgotPassword(payload: ForgotPasswordPayload): Observable<AuthMessageResponse> {
    return this.api.forgotPassword(payload);
  }

  /** Restablece la contraseña usando el código OTP de 6 dígitos. */
  resetPassword(payload: ResetPasswordPayload): Observable<AuthMessageResponse> {
    return this.api.resetPassword(payload);
  }

  /** Consulta los detalles públicos de una invitación antes de aceptarla. */
  previewInvitation(token: string): Observable<InvitationPreviewResponse> {
    return this.api.previewInvitation(token);
  }

  /** Acepta una invitación creando una cuenta nueva y abriendo sesión. */
  acceptInvitation(payload: AcceptInvitationPayload): Observable<AuthSessionPayload> {
    return this.api.acceptInvitation(payload).pipe(
      tap((sessionPayload) => {
        this.tenantService?.clearTenant();
        this.tenantService?.setBackendTenant?.(sessionPayload.tenant ?? null);
        this.session.setSession(sessionPayload, { persistent: true });
      }),
    );
  }

  /** Reclama una invitación con la sesión autenticada actual y actualiza sus contextos. */
  claimInvitation(token: string): Observable<ClaimInvitationResponse> {
    return this.api.claimInvitation(token).pipe(
      tap((res) => {
        this.session.setContexts(res.contexts);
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

/** Ejecuta el trabajo de una pestaña a la vez, donde el navegador lo permite. */
function inTurn<T>(name: string, work: () => Observable<T>): Observable<T> {
  const locks = globalThis.navigator?.locks;
  return locks ? from(locks.request(name, () => firstValueFrom(work()))) as Observable<T> : defer(work);
}
