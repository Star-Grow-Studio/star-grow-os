import { HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { delay, of, throwError, type Observable } from 'rxjs';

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
import { Permission } from '@core/permissions/models/permission.model';
import { UserRole } from '@core/permissions/models/role.model';

/** Latencia simulada (ms). */
const MOCK_LATENCY_MS = 400;

/** Vigencia simulada del access token (segundos). */
const MOCK_EXPIRES_IN_SECONDS = 3600;

/**
 * ============================================================
 * IMPLEMENTACIÓN SIMULADA · SÓLO DESARROLLO (`useMockBackend`)
 * ============================================================
 *
 * No representa datos de ninguna empresa real: existe únicamente para poder
 * validar la arquitectura (guards, roles, sesión) sin backend. Si se activa
 * `useMockBackend` en producción, la aplicación no debería desplegarse.
 */

/** Credenciales de demostración. Compartidas por la API simulada y la vista de login. */
export const MOCK_PASSWORD = 'demo1234';

/** Cuentas de demostración (una por rol) para probar el enrutamiento por rol. */
export const MOCK_USERS: readonly User[] = [
  createMockUser('1', 'platform@demo.dev', 'Platform', 'Admin', UserRole.PLATFORM_ADMIN),
  createMockUser('2', 'admin@demo.dev', 'Tenant', 'Admin', UserRole.TENANT_ADMIN),
  createMockUser('3', 'owner@demo.dev', 'Tenant', 'Owner', UserRole.OWNER),
  createMockUser('4', 'employee@demo.dev', 'Tenant', 'Employee', UserRole.EMPLOYEE),
];

/** Cuenta de demostración mostrada en la vista de login cuando el backend está simulado. */
export interface DemoAccount {
  readonly email: string;
  readonly password: string;
  readonly role: UserRole;
}

/** Cuentas de demostración (mismas credenciales que `MockAuthApi`). */
export const DEMO_ACCOUNTS: readonly DemoAccount[] = MOCK_USERS.map((user) => ({
  email: user.email,
  password: MOCK_PASSWORD,
  role: user.roles[0] ?? UserRole.EMPLOYEE,
}));

/** Lista de permisos vacía reutilizable (evita casts en las cuentas simuladas). */
const EMPTY_PERMISSIONS: readonly Permission[] = [];

@Injectable()
export class MockAuthApi extends AuthApi {
  private currentUser: User | null = null;

  override login(credentials: AuthCredentials): Observable<AuthSessionPayload> {
    const user = this.findUser(credentials.email);

    if (!user || credentials.password !== MOCK_PASSWORD) {
      return throwError(() => invalidCredentialsError());
    }

    this.currentUser = user;
    const isPlatform = user.roles.includes(UserRole.PLATFORM_ADMIN);
    const activeContext = isPlatform
      ? ({ type: 'platform' } as const)
      : ({ type: 'tenant', tenantId: 'mock-tenant-demo', name: 'Empresa Demo', slug: 'demo' } as const);

    return of({
      user,
      tokens: {
        accessToken: `mock-access-${user.id}`,
        refreshToken: `mock-refresh-${user.id}`,
        expiresIn: MOCK_EXPIRES_IN_SECONDS,
      },
      ctx: activeContext.type,
      contexts: [activeContext],
      activeContext,
      mustChangePassword: false,
    }).pipe(delay(MOCK_LATENCY_MS));
  }

  override selectContext(payload: SelectContextPayload): Observable<AuthTokens> {
    if (!this.currentUser) {
      return throwError(() => invalidCredentialsError());
    }

    const suffix = payload.type === 'platform' ? 'platform' : payload.tenantId;
    return of({
      accessToken: `mock-access-${this.currentUser.id}-${suffix}`,
      refreshToken: `mock-refresh-${this.currentUser.id}-${suffix}`,
      expiresIn: MOCK_EXPIRES_IN_SECONDS,
    }).pipe(delay(MOCK_LATENCY_MS));
  }

  override listContexts(): Observable<readonly ContextOption[]> {
    if (!this.currentUser) {
      return of([]);
    }
    const isPlatform = this.currentUser.roles.includes(UserRole.PLATFORM_ADMIN);
    return of(
      isPlatform
        ? ([{ type: 'platform' }] as const)
        : ([{ type: 'tenant', tenantId: 'mock-tenant-demo', name: 'Empresa Demo', slug: 'demo' }] as const),
    ).pipe(delay(MOCK_LATENCY_MS));
  }

  override refresh(refreshToken: string): Observable<AuthTokens> {
    if (!this.currentUser || !refreshToken.startsWith('mock-refresh-')) {
      return throwError(() => invalidCredentialsError());
    }

    return of({
      accessToken: `mock-access-${this.currentUser.id}`,
      refreshToken: `mock-refresh-${this.currentUser.id}`,
      expiresIn: MOCK_EXPIRES_IN_SECONDS,
    }).pipe(delay(MOCK_LATENCY_MS));
  }

  override logout(): Observable<void> {
    this.currentUser = null;

    return of(undefined).pipe(delay(MOCK_LATENCY_MS));
  }

  override loadCurrentUser(): Observable<User> {
    if (!this.currentUser) {
      return throwError(() => invalidCredentialsError());
    }

    return of(this.currentUser).pipe(delay(MOCK_LATENCY_MS));
  }

  override loadSessionContext(): Observable<AuthSessionContextSnapshot> {
    if (!this.currentUser) {
      return throwError(() => invalidCredentialsError());
    }

    const isPlatform = this.currentUser.roles.includes(UserRole.PLATFORM_ADMIN);
    return of({
      user: this.currentUser,
      ctx: isPlatform ? ('platform' as const) : ('tenant' as const),
      mustChangePassword: false,
      backendRole: null,
      tenant: isPlatform ? null : { id: 'mock-tenant-demo', name: 'Empresa Demo', slug: 'demo' },
      backendPermissions: [],
      backendModules: [],
    }).pipe(delay(MOCK_LATENCY_MS));
  }

  override changePassword(_payload: ChangePasswordPayload): Observable<AuthTokens> {
    if (!this.currentUser) {
      return throwError(() => invalidCredentialsError());
    }

    return of({
      accessToken: `mock-access-${this.currentUser.id}`,
      refreshToken: `mock-refresh-${this.currentUser.id}`,
      expiresIn: MOCK_EXPIRES_IN_SECONDS,
    }).pipe(delay(MOCK_LATENCY_MS));
  }

  override forgotPassword(_payload: ForgotPasswordPayload): Observable<AuthMessageResponse> {
    return of({
      message: 'Si el correo está registrado, recibirás un código de verificación.',
    }).pipe(delay(MOCK_LATENCY_MS));
  }

  override resetPassword(_payload: ResetPasswordPayload): Observable<AuthMessageResponse> {
    return of({
      message: 'Contraseña actualizada. Inicia sesión con la nueva contraseña.',
    }).pipe(delay(MOCK_LATENCY_MS));
  }

  override previewInvitation(_token: string): Observable<InvitationPreviewResponse> {
    return of({
      email: 'invitado@demo.local',
      tenantName: 'Empresa Demo',
      groupNames: 'Colaboradores',
      userExists: false,
      expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
    }).pipe(delay(MOCK_LATENCY_MS));
  }

  override acceptInvitation(payload: AcceptInvitationPayload): Observable<AuthSessionPayload> {
    const user = createMockUser('inv', 'invitado@demo.local', payload.firstName, payload.lastName, UserRole.EMPLOYEE);
    this.currentUser = user;
    const activeContext = { type: 'tenant', tenantId: 'mock-tenant-demo', name: 'Empresa Demo', slug: 'demo' } as const;
    return of({
      user,
      tokens: {
        accessToken: `mock-access-${user.id}`,
        refreshToken: `mock-refresh-${user.id}`,
        expiresIn: MOCK_EXPIRES_IN_SECONDS,
      },
      ctx: 'tenant' as const,
      contexts: [activeContext],
      activeContext,
      mustChangePassword: false,
    }).pipe(delay(MOCK_LATENCY_MS));
  }

  override claimInvitation(_token: string): Observable<ClaimInvitationResponse> {
    return of<ClaimInvitationResponse>({
      tenantId: 'mock-tenant-demo',
      tenantName: 'Empresa Demo',
      contexts: [{ type: 'tenant', tenantId: 'mock-tenant-demo', name: 'Empresa Demo', slug: 'demo' }],
    }).pipe(delay(MOCK_LATENCY_MS));
  }

  private findUser(email: string): User | null {
    const normalized = email.trim().toLowerCase();

    return MOCK_USERS.find((user) => user.email === normalized) ?? null;
  }
}

function createMockUser(
  id: string,
  email: string,
  firstName: string,
  lastName: string,
  role: UserRole,
): User {
  return {
    id: `mock-user-${id}`,
    email,
    firstName,
    lastName,
    roles: [role],
    // Vacío a propósito: PermissionService aplica la matriz por defecto del rol.
    permissions: EMPTY_PERMISSIONS,
    locale: 'es',
  };
}

function invalidCredentialsError(): HttpErrorResponse {
  return new HttpErrorResponse({
    status: 401,
    statusText: 'Unauthorized',
    error: { code: 'INVALID_CREDENTIALS', message: 'Credenciales inválidas.' },
  });
}
