import { Injectable, computed, inject, signal } from '@angular/core';

import type {
  AuthSessionContextSnapshot,
  AuthSessionPayload,
  AuthTokens,
  BackendRole,
  BackendTenantSummary,
  ContextOption,
  Session,
  SessionContext,
} from '@core/auth/models/session.model';
import type { User } from '@core/auth/models/user.model';
import { jwtExpirationIso } from '@core/auth/utils/auth-mapper';
import type { Permission } from '@core/permissions/models/permission.model';
import { UserRole } from '@core/permissions/models/role.model';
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
 * Qué pasó con la sesión guardada desde la última vez que se leyó:
 * sin cambios, otra pestaña renovó los tokens, cambió de usuario o empresa, o se cerró.
 */
export type StoredSessionState = 'same' | 'rotated' | 'switched' | 'gone';

/**
 * Estado de la sesión: ÚNICA fuente de verdad de usuario, tokens, contexto y vigencia.
 *
 * Persiste en `localStorage` o `sessionStorage` según la preferencia del
 * usuario. En modo conectado a `api-stos`, conserva los `contexts` devueltos
 * en el login y los permisos/módulos efectivos cargados desde `/api/me/access`.
 */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly storage = inject(StorageService);

  private readonly sessionState = signal<Session | null>(null);
  private readonly persistence = signal<StorageTarget>('local');

  readonly session = this.sessionState.asReadonly();
  /** El usuario pidió recordar la sesión en este dispositivo. */
  readonly persistent = computed(() => this.persistence() === 'local');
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

  /** Contexto activo de `api-stos` (`none`, `platform` o `tenant`). */
  readonly ctx = computed<SessionContext>(() => {
    const current = this.sessionState();
    if (!current) {
      return 'none';
    }
    if (current.ctx) {
      return current.ctx;
    }
    // Compatibilidad con sesiones mock/tests antiguos que no declaran `ctx`.
    return current.user.roles.includes(UserRole.PLATFORM_ADMIN) ? 'platform' : 'tenant';
  });

  readonly contexts = computed<readonly ContextOption[]>(
    () => this.sessionState()?.contexts ?? [],
  );
  readonly activeContext = computed<ContextOption | null>(
    () => this.sessionState()?.activeContext ?? null,
  );
  readonly mustChangePassword = computed<boolean>(
    () => this.sessionState()?.mustChangePassword ?? false,
  );
  readonly backendPermissions = computed<readonly string[]>(
    () => this.sessionState()?.backendPermissions ?? [],
  );
  readonly backendModules = computed<readonly string[]>(
    () => this.sessionState()?.backendModules ?? [],
  );
  readonly backendRole = computed<BackendRole | null>(
    () => this.sessionState()?.backendRole ?? null,
  );
  readonly backendTenant = computed<BackendTenantSummary | null>(
    () => this.sessionState()?.tenant ?? null,
  );

  /**
   * Restaura la sesión persistida. Se ejecuta durante el arranque de la app.
   * Si existe `refreshToken`, permite restaurar aunque el `accessToken` de 15 min
   * haya expirado para renovarlo inmediatamente al inicializar.
   */
  restore(): void {
    this.restoreFrom('local') ?? this.restoreFrom('session');
  }

  /** Adopta la sesión guardada si otra pestaña la cambió. */
  syncFromStorage(): StoredSessionState {
    const current = this.sessionState();
    const stored = this.storage.read<Session>(STORAGE_KEYS.session, this.persistence());

    if (!current || !stored) {
      return 'gone';
    }

    if (stored.tokens.refreshToken === current.tokens.refreshToken) {
      return 'same';
    }

    this.sessionState.set(stored);

    return contextKey(stored) === contextKey(current) ? 'rotated' : 'switched';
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
      ctx: payload.ctx,
      contexts: payload.contexts,
      activeContext: payload.activeContext,
      mustChangePassword: payload.mustChangePassword,
      backendRole: payload.backendRole,
      tenant: payload.tenant,
      backendPermissions: payload.backendPermissions,
      backendModules: payload.backendModules,
    };

    this.persistence.set(persistent ? 'local' : 'session');
    this.sessionState.set(session);
    this.persist(session);

    return session;
  }

  /** Actualiza los tokens (por ejemplo tras un refresh, select-context o change-password). */
  updateTokens(tokens: AuthTokens): void {
    const current = this.sessionState();

    if (!current) {
      return;
    }

    const issuedAt = new Date();
    const session: Session = {
      ...current,
      tokens,
      issuedAt: issuedAt.toISOString(),
      expiresAt: calculateExpiration(issuedAt, tokens) ?? current.expiresAt,
    };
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

  /** Nombre y logo recién guardados de la empresa: el próximo arranque ya los muestra. */
  patchTenant(changes: Pick<BackendTenantSummary, 'name' | 'logoUrl'>): void {
    const current = this.sessionState();

    if (!current?.tenant) {
      return;
    }

    const session: Session = { ...current, tenant: { ...current.tenant, ...changes } };
    this.sessionState.set(session);
    this.persist(session);
  }

  /** Actualiza la instantánea de contexto, rol, tenant y permisos efectivos desde `/me` y `/me/access`. */
  applyContextSnapshot(
    snapshot: AuthSessionContextSnapshot,
    activeContext?: ContextOption | null,
  ): void {
    const current = this.sessionState();

    if (!current) {
      return;
    }

    const resolvedActiveContext =
      activeContext !== undefined
        ? activeContext
        : snapshot.ctx === 'platform'
          ? ({ type: 'platform' } as const)
          : snapshot.ctx === 'tenant' && snapshot.tenant
            ? ({
                type: 'tenant',
                tenantId: snapshot.tenant.id,
                name: snapshot.tenant.name,
                slug: snapshot.tenant.slug,
              } as const)
            : null;

    const session: Session = {
      ...current,
      user: snapshot.user,
      ctx: snapshot.ctx,
      activeContext: resolvedActiveContext,
      mustChangePassword: snapshot.mustChangePassword,
      backendRole: snapshot.backendRole,
      tenant: snapshot.tenant,
      backendPermissions: snapshot.backendPermissions,
      backendModules: snapshot.backendModules,
    };
    this.sessionState.set(session);
    this.persist(session);
  }

  /** Actualiza la lista de contextos disponibles del usuario. */
  setContexts(contexts: readonly ContextOption[]): void {
    const current = this.sessionState();
    if (!current) {
      return;
    }

    const session: Session = { ...current, contexts };
    this.sessionState.set(session);
    this.persist(session);
  }

  /** Limpia los permisos y contexto activo sin cerrar tokens (útil antes de cambiar de contexto). */
  clearAccess(): void {
    const current = this.sessionState();
    if (!current) {
      return;
    }

    const session: Session = {
      ...current,
      backendPermissions: [],
      backendModules: [],
    };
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

/** Identifica quién actúa y sobre qué empresa. */
function contextKey(session: Session): string {
  const active = session.activeContext;
  return `${session.user.id}:${active?.type === 'tenant' ? active.tenantId : (active?.type ?? '')}`;
}

/**
 * Una sesión es válida si existe y:
 * - posee un `refreshToken` (permite renovar un `accessToken` expirado), o
 * - su `accessToken` aún no expiró (o no declara expiración).
 */
function isSessionActive(session: Session | null): boolean {
  if (!session) {
    return false;
  }

  if (session.tokens.refreshToken) {
    return true;
  }

  if (!session.expiresAt) {
    return true;
  }

  return new Date(session.expiresAt).getTime() > Date.now();
}

/** Calcula la expiración a partir de `expiresIn` (segundos) o del claim `exp` del JWT. */
function calculateExpiration(issuedAt: Date, tokens: AuthTokens): string | null {
  if (typeof tokens.expiresIn === 'number' && tokens.expiresIn > 0) {
    return new Date(issuedAt.getTime() + tokens.expiresIn * MILLISECONDS_PER_SECOND).toISOString();
  }

  return jwtExpirationIso(tokens.accessToken);
}
