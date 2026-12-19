import { createAppError } from '@shared/models/app-error.model';
import { STORAGE_KEYS } from '@core/storage/storage-keys';
import '@angular/compiler';
import { TestBed } from '@angular/core/testing';
import { forkJoin, of, Subject, throwError, firstValueFrom } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  AuthMessageResponse,
  AuthSessionContextSnapshot,
  AuthSessionPayload,
  AuthTokens,
} from '@core/auth/models/session.model';
import { AuthApi } from '@core/auth/services/auth-api';
import { AuthService } from '@core/auth/services/auth.service';
import { SessionService } from '@core/auth/services/session.service';
import { APP_CONFIG } from '@core/config/services/app-config.service';
import { UserRole } from '@core/permissions/models/role.model';
import { StorageService } from '@core/storage/services/storage.service';

class MemoryStorageService {
  private readonly store = new Map<string, unknown>();

  read<T>(key: string, target = 'local'): T | null {
    return (this.store.get(`${target}:${key}`) as T) ?? null;
  }

  write<T>(key: string, value: T, target = 'local'): void {
    this.store.set(`${target}:${key}`, value);
  }

  remove(key: string, target = 'local'): void {
    this.store.delete(`${target}:${key}`);
  }
}

describe('AuthService', () => {
  let service: AuthService;
  let session: SessionService;
  let apiMock: {
    login: ReturnType<typeof vi.fn>;
    selectContext: ReturnType<typeof vi.fn>;
    listContexts: ReturnType<typeof vi.fn>;
    refresh: ReturnType<typeof vi.fn>;
    logout: ReturnType<typeof vi.fn>;
    loadCurrentUser: ReturnType<typeof vi.fn>;
    loadSessionContext: ReturnType<typeof vi.fn>;
    changePassword: ReturnType<typeof vi.fn>;
    forgotPassword: ReturnType<typeof vi.fn>;
    resetPassword: ReturnType<typeof vi.fn>;
    previewInvitation: ReturnType<typeof vi.fn>;
    acceptInvitation: ReturnType<typeof vi.fn>;
    claimInvitation: ReturnType<typeof vi.fn>;
  };

  const basePayload: AuthSessionPayload = {
    user: {
      id: 'u1',
      email: 'admin@platform.local',
      firstName: 'Super',
      lastName: 'Demo',
      roles: [],
      permissions: [],
    },
    tokens: { accessToken: 'acc-1', refreshToken: 'ref-1' },
    ctx: 'none',
    contexts: [
      { type: 'platform' },
      { type: 'tenant', tenantId: 't1', name: 'Empresa Demo', slug: 'demo' },
    ],
    activeContext: null,
    mustChangePassword: false,
  };

  beforeEach(() => {
    apiMock = {
      login: vi.fn(() => of(basePayload)),
      selectContext: vi.fn(() => of({ accessToken: 'acc-2', refreshToken: 'ref-2' })),
      listContexts: vi.fn(() => of(basePayload.contexts ?? [])),
      refresh: vi.fn(() => of({ accessToken: 'acc-ref', refreshToken: 'ref-ref' })),
      logout: vi.fn(() => of(undefined)),
      loadCurrentUser: vi.fn(() => of(basePayload.user)),
      loadSessionContext: vi.fn(() =>
        of<AuthSessionContextSnapshot>({
          user: { ...basePayload.user, roles: [UserRole.TENANT_ADMIN] },
          ctx: 'tenant',
          mustChangePassword: false,
          backendRole: { code: 'tenant_admin', name: 'Administrador' },
          tenant: { id: 't1', name: 'Empresa Demo', slug: 'demo' },
          backendPermissions: ['sales:access'],
          backendModules: ['sales'],
        }),
      ),
      changePassword: vi.fn(() => of({ accessToken: 'acc-cp', refreshToken: 'ref-cp' })),
      forgotPassword: vi.fn(() => of<AuthMessageResponse>({ message: 'OK' })),
      resetPassword: vi.fn(() => of<AuthMessageResponse>({ message: 'OK' })),
      previewInvitation: vi.fn(),
      acceptInvitation: vi.fn(() => of(basePayload)),
      claimInvitation: vi.fn(() =>
        of({
          tenantId: 't2',
          tenantName: 'Nueva Empresa',
          contexts: [
            ...(basePayload.contexts ?? []),
            { type: 'tenant', tenantId: 't2', name: 'Nueva Empresa', slug: 'nueva' },
          ],
        }),
      ),
    };

    TestBed.configureTestingModule({
      providers: [
        AuthService,
        SessionService,
        { provide: StorageService, useClass: MemoryStorageService },
        { provide: AuthApi, useValue: apiMock },
        {
          provide: APP_CONFIG,
          useValue: {
            appName: 'Star Grow OS',
            version: '0.1.0',
            environment: 'development',
            apiUrl: 'http://localhost:3000/api',
            apiTimeoutMs: 15000,
            logging: { level: 'silent', enableConsole: false },
            features: { useMockBackend: true, useMockAuth: false },
            tenant: {
              strategy: 'hostname',
              headerName: 'X-Tenant-Slug',
              defaultSlug: 'demo',
              reservedSubdomains: ['localhost'],
              queryParam: 'tenant',
            },
            pwa: { enabled: false, registrationStrategy: '' },
          },
        },
      ],
    });

    service = TestBed.inject(AuthService);
    session = TestBed.inject(SessionService);
  });

  describe('renovación transparente', () => {
    const signIn = () =>
      firstValueFrom(service.login({ email: 'admin@platform.local', password: 'Dev12345!', remember: true }));
    const failWith = (kind: 'network' | 'unauthorized') =>
      apiMock.refresh.mockReturnValue(throwError(() => createAppError({ kind, userMessage: kind })));

    it('conserva la sesión si el servidor no responde', async () => {
      await signIn();
      failWith('network');
      await expect(firstValueFrom(service.refreshOnce())).rejects.toBeTruthy();
      expect(session.refreshToken()).toBe('ref-1');
    });

    it('la cierra si el servidor la rechaza', async () => {
      await signIn();
      failWith('unauthorized');
      await expect(firstValueFrom(service.refreshOnce())).rejects.toBeTruthy();
      expect(session.isAuthenticated()).toBe(false);
    });

    it('usa los tokens que otra pestaña ya renovó en vez de reutilizar los viejos', async () => {
      await signIn();
      const storage = TestBed.inject(StorageService);
      storage.write(STORAGE_KEYS.session, {
        ...session.session()!,
        tokens: { accessToken: 'acc-otra', refreshToken: 'ref-otra' },
      });
      await expect(firstValueFrom(service.refreshOnce())).resolves.toEqual({
        accessToken: 'acc-otra',
        refreshToken: 'ref-otra',
      });
      expect(apiMock.refresh).not.toHaveBeenCalled();
    });
  });

  it('comparte un único refresh en vuelo para llamadas concurrentes (refreshOnce)', async () => {
    await new Promise<void>((resolve) => {
      service.login({ email: 'admin@platform.local', password: 'Dev12345!', remember: true }).subscribe(() => resolve());
    });

    const refreshSubject = new Subject<AuthTokens>();
    apiMock.refresh.mockReturnValue(refreshSubject.asObservable());

    let results: AuthTokens[] = [];
    forkJoin([service.refreshOnce(), service.refreshOnce(), service.refreshOnce()]).subscribe(
      (res) => {
        results = res;
      },
    );

    expect(apiMock.refresh).toHaveBeenCalledTimes(1);
    refreshSubject.next({ accessToken: 'acc-new', refreshToken: 'ref-new' });
    refreshSubject.complete();

    expect(results).toHaveLength(3);
    expect(session.accessToken()).toBe('acc-new');
    expect(session.refreshToken()).toBe('ref-new');
  });

  it('selecciona contexto, actualiza tokens y carga /me + /me/access', async () => {
    await new Promise<void>((resolve) => {
      service.login({ email: 'admin@platform.local', password: 'Dev12345!', remember: true }).subscribe(() => resolve());
    });

    await new Promise<void>((resolve) => {
      service
        .selectContext({ type: 'tenant', tenantId: 't1', name: 'Empresa Demo', slug: 'demo' })
        .subscribe((snapshot) => {
          expect(snapshot.ctx).toBe('tenant');
          expect(session.accessToken()).toBe('acc-2');
          expect(session.backendPermissions()).toEqual(['sales:access']);
          expect(session.roles()).toEqual([UserRole.TENANT_ADMIN]);
          resolve();
        });
    });
  });

  it('limpia la sesión cuando falla el refresh', async () => {
    await new Promise<void>((resolve) => {
      service.login({ email: 'admin@platform.local', password: 'Dev12345!', remember: true }).subscribe(() => resolve());
    });

    apiMock.refresh.mockReturnValue(throwError(() => createAppError({ kind: 'unauthorized', userMessage: 'revocado' })));

    await new Promise<void>((resolve) => {
      service.refreshOnce().subscribe({
        error: () => {
          expect(session.isAuthenticated()).toBe(false);
          expect(session.accessToken()).toBeNull();
          resolve();
        },
      });
    });
  });

  it('reclama una invitación y actualiza la lista de contextos de la sesión', async () => {
    await new Promise<void>((resolve) => {
      service.login({ email: 'admin@platform.local', password: 'Dev12345!', remember: true }).subscribe(() => resolve());
    });

    await new Promise<void>((resolve) => {
      service.claimInvitation('tok-123').subscribe((res) => {
        expect(res.tenantId).toBe('t2');
        expect(session.contexts()).toHaveLength(3);
        resolve();
      });
    });
  });
});
