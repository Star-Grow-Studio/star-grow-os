import type { User } from '@core/auth/models/user.model';

/** Contexto activo de sesión emitido por `api-stos`. */
export type SessionContext = 'none' | 'platform' | 'tenant';

/** Opción de contexto disponible para el usuario tras el login. */
export type ContextOption =
  | { readonly type: 'platform' }
  | { readonly type: 'tenant'; readonly tenantId: string; readonly name: string; readonly slug: string };

/** Cuerpo enviado a `POST /auth/select-context`. */
export type SelectContextPayload =
  | { readonly type: 'platform' }
  | { readonly type: 'tenant'; readonly tenantId: string };

/** Rol reportado por `GET /me`. */
export interface BackendRole {
  readonly code: string;
  readonly name: string;
}

/** Resumen del tenant activo reportado por `GET /me`. */
export interface BackendTenantSummary {
  readonly logoUrl?: string | null;
  readonly id: string;
  readonly name: string;
  readonly slug: string;
}

/** Tokens emitidos por la API. */
export interface AuthTokens {
  readonly accessToken: string;
  readonly refreshToken?: string;
  /** Vigencia del access token en segundos (convención OAuth 2). */
  readonly expiresIn?: number;
}

/** Respuesta cruda de `POST /auth/login` en `api-stos`. */
export interface LoginResponse {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly mustChangePassword: boolean;
  readonly contexts: readonly ContextOption[];
  readonly active: ContextOption | null;
}

/** Respuesta cruda de `GET /me` en `api-stos`. */
export interface MeResponse {
  readonly id: string;
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly avatarUrl?: string | null;
  readonly mustChangePassword: boolean;
  readonly ctx: SessionContext;
  readonly role: BackendRole | null;
  readonly tenant: BackendTenantSummary | null;
}

/** Respuesta cruda de `GET /me/access` en `api-stos`. */
export interface MeAccessResponse {
  readonly ctx: SessionContext;
  readonly tenantId: string | null;
  readonly permissions: readonly string[];
  readonly modules: readonly string[];
}

/** Cuerpo enviado a `POST /auth/password/change`. */
export interface ChangePasswordPayload {
  readonly currentPassword: string;
  readonly newPassword: string;
}

/** Cuerpo enviado a `POST /auth/password/forgot`. */
export interface ForgotPasswordPayload {
  readonly email: string;
}

/** Cuerpo enviado a `POST /auth/password/reset`. */
export interface ResetPasswordPayload {
  readonly email: string;
  readonly code: string;
  readonly newPassword: string;
}

/** Respuesta estándar con mensaje informativo del backend. */
export interface AuthMessageResponse {
  readonly message: string;
}

/** Vista previa de invitación devuelta por `GET /auth/invitations/preview`. */
export interface InvitationPreviewResponse {
  readonly email: string;
  readonly tenantName: string;
  /** Grupos de permisos a los que entra, separados por coma. */
  readonly groupNames: string | null;
  readonly userExists: boolean;
  readonly expiresAt: string;
}

/** Cuerpo enviado a `POST /auth/invitations/accept` (usuario nuevo). */
export interface AcceptInvitationPayload {
  readonly token: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly password: string;
}

/** Respuesta de `POST /auth/invitations/claim` (usuario existente). */
export interface ClaimInvitationResponse {
  readonly tenantId: string;
  readonly tenantName: string;
  readonly contexts: readonly ContextOption[];
}

/** Instantánea de perfil y permisos efectivos tras resolver sesión/contexto. */
export interface AuthSessionContextSnapshot {
  readonly user: User;
  readonly ctx: SessionContext;
  readonly mustChangePassword: boolean;
  readonly backendRole: BackendRole | null;
  readonly tenant: BackendTenantSummary | null;
  readonly backendPermissions: readonly string[];
  readonly backendModules: readonly string[];
}

/** Sesión activa: usuario + tokens + vigencia + metadatos de contexto `api-stos`. */
export interface Session {
  readonly user: User;
  readonly tokens: AuthTokens;
  /** Momento de emisión (ISO 8601). */
  readonly issuedAt: string;
  /** Momento de expiración del access token (ISO 8601) o `null` si no se conoce. */
  readonly expiresAt: string | null;
  readonly ctx?: SessionContext;
  readonly contexts?: readonly ContextOption[];
  readonly activeContext?: ContextOption | null;
  readonly mustChangePassword?: boolean;
  readonly backendRole?: BackendRole | null;
  readonly tenant?: BackendTenantSummary | null;
  readonly backendPermissions?: readonly string[];
  readonly backendModules?: readonly string[];
}

/** Carga normalizada producida por `AuthApi.login`. */
export interface AuthSessionPayload {
  readonly user: User;
  readonly tokens: AuthTokens;
  readonly ctx?: SessionContext;
  readonly contexts?: readonly ContextOption[];
  readonly activeContext?: ContextOption | null;
  readonly mustChangePassword?: boolean;
  readonly backendRole?: BackendRole | null;
  readonly tenant?: BackendTenantSummary | null;
  readonly backendPermissions?: readonly string[];
  readonly backendModules?: readonly string[];
}
