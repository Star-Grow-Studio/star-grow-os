import { Injectable, computed, inject, signal } from '@angular/core';

import type {
  AuthSessionPayload,
  AuthTokens,
  Session,
} from '@core/auth/models/session.model';
import type { User } from '@core/auth/models/user.model';
import type { Permission } from '@core/permissions/models/permission.model';
import type { UserRole } from '@core/permissions/models/role.model';
import { STORAGE_KEYS } from '@core/storage/storage-keys';
import type { StorageTarget } from '@core/storage/models/storage.model';
import { StorageService } from '@core/storage/services/storage.service';

/** Opciones al establecer una sesión. */
export interface SetSessionOptions {
  /** `true` → `localStorage` (recordar); `false` → `sessionStorage`. */
  readonly persistent?: boolean;
}

const MILLISECONDS_PER_SECOND = 1000;

/**
 * Estado de la sesión: ÚNICA fuente de verdad de usuario, tokens y vigencia.
 *
 * Persiste en `localStorage` o `sessionStorage` según la preferencia del
 * usuario. Nota de seguridad: con el backend real se evaluará migrar a cookies
 * `httpOnly` gestionadas por la API (ver docs/architecture.md).
 */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly storage = inject(StorageService);

  private readonly sessionState = signal<Session | null>(null);
  private readonly persistence = signal<StorageTarget>('local');

  readonly session = this.sessionState.asReadonly();
  readonly user = computed<User | null>(() => this.sessionState()?.user ?? null);
  readonly accessToken = computed<string | null>(
    () => this.sessionState()?.tokens.accessToken ?? null,
  );
  readonly refreshToken = computed<string | null>(
    () => this.sessionState()?.tokens.refreshToken ?? null,
  );
  readonly roles = computed<readonly UserRole[]>(() => this.user()?.roles ?? []);
  readonly permissions = computed<readonly Permission[]>(() => this.user()?.permissions ?? []);
  readonly isAuthenticated = computed(() => isSessionActive(this.sessionState()));

  /**
   * Restaura la sesión persistida. Se ejecuta durante el arranque de la app.
   * Un token expirado se descarta para evitar estados inconsistentes.
   */
  restore(): void {
    this.restoreFrom('local') ?? this.restoreFrom('session');
  }

  /** Establece la sesión tras un login correcto. */
  setSession(payload: AuthSessionPayload, options: SetSessionOptions = {}): Session {
    const persistent = options.persistent ?? true;
    const issuedAt = new Date();
    const session: Session = {
      user: payload.user,
      tokens: payload.tokens,
      issuedAt: issuedAt.toISOString(),
      expiresAt: calculateExpiration(issuedAt, payload.tokens),
    };

    this.persistence.set(persistent ? 'local' : 'session');
    this.sessionState.set(session);
    this.persist(session);

    return session;
  }

  /** Actualiza los tokens (por ejemplo tras un refresh). */
  updateTokens(tokens: AuthTokens): void {
    const current = this.sessionState();

    if (!current) {
      return;
    }

    const session: Session = { ...current, tokens };
    this.sessionState.set(session);
    this.persist(session);
  }

  /** Reemplaza los datos del usuario conservando la sesión. */
  patchUser(user: User): void {
    const current = this.sessionState();

    if (!current) {
      return;
    }

    const session: Session = { ...current, user };
    this.sessionState.set(session);
    this.persist(session);
  }

  /** Cierra la sesión local eliminando cualquier persistencia previa. */
  clear(): void {
    this.sessionState.set(null);
    this.removePersisted();
  }

  private persist(session: Session): void {
    this.removePersisted();
    this.storage.write(STORAGE_KEYS.session, session, this.persistence());
  }

  private restoreFrom(target: StorageTarget): Session | null {
    const persisted = this.storage.read<Session>(STORAGE_KEYS.session, target);

    if (!persisted) {
      return null;
    }

    if (!isSessionActive(persisted)) {
      this.storage.remove(STORAGE_KEYS.session, target);

      return null;
    }

    this.persistence.set(target);
    this.sessionState.set(persisted);

    return persisted;
  }

  private removePersisted(): void {
    this.storage.remove(STORAGE_KEYS.session, 'local');
    this.storage.remove(STORAGE_KEYS.session, 'session');
  }
}

/** Una sesión es válida si existe y no ha expirado (o no declara expiración). */
function isSessionActive(session: Session | null): boolean {
  if (!session) {
    return false;
  }

  if (!session.expiresAt) {
    return true;
  }

  return new Date(session.expiresAt).getTime() > Date.now();
}

/** Calcula la expiración a partir de `expiresIn` (segundos). */
function calculateExpiration(issuedAt: Date, tokens: AuthTokens): string | null {
  if (typeof tokens.expiresIn !== 'number' || tokens.expiresIn <= 0) {
    return null;
  }

  return new Date(issuedAt.getTime() + tokens.expiresIn * MILLISECONDS_PER_SECOND).toISOString();
}
