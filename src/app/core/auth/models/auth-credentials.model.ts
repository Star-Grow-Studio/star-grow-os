/** Credenciales enviadas al endpoint de login. */
export interface AuthCredentials {
  readonly email: string;
  readonly password: string;
  /** Si es `true`, la sesión se conserva entre pestañas y reinicios. */
  readonly remember: boolean;
}
