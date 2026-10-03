import type { User } from '@core/auth/models/user.model';

/** Tokens emitidos por la API. */
export interface AuthTokens {
  readonly accessToken: string;
  readonly refreshToken?: string;
  /** Vigencia del access token en segundos (convención OAuth 2). */
  readonly expiresIn?: number;
}

/** Sesión activa: usuario + tokens + vigencia. */
export interface Session {
  readonly user: User;
  readonly tokens: AuthTokens;
  /** Momento de emisión (ISO 8601). */
  readonly issuedAt: string;
  /** Momento de expiración (ISO 8601) o `null` si no se conoce. */
  readonly expiresAt: string | null;
}

/** Respuesta del endpoint de login. */
export interface AuthSessionPayload {
  readonly user: User;
  readonly tokens: AuthTokens;
}
