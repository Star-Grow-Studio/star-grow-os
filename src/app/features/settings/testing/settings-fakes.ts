import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';

import { AuthService } from '@core/auth/services/auth.service';
import { ApiService } from '@core/http/api.service';
import { NotificationService } from '@core/notifications/services/notification.service';
import { PushNotificationsService } from '@features/assignments/services/push-notifications.service';
import { PermissionService } from '@core/permissions/services/permission.service';
import { SessionService } from '@core/auth/services/session.service';
import { StorageService } from '@core/storage/services/storage.service';
import { TenantService } from '@core/tenant/services/tenant.service';
import { ThemeService } from '@core/theme/services/theme.service';

export const ME = {
  id: 'u1',
  email: 'ana@demo.local',
  firstName: 'Ana',
  lastName: 'Ruiz',
  phone: null,
  jobTitle: 'Residente',
  specialty: null,
  location: null,
  avatarUrl: null,
  joinedAt: '2026-01-15T10:00:00Z',
  role: { name: 'Administrador' },
};

export const ORGANIZATION = {
  name: 'Empresa Demo',
  taxId: '900.1',
  registryNumber: null,
  contactEmail: null,
  phone: null,
  address: null,
  city: null,
  logoUrl: null,
  planName: 'Profesional',
  maxUsers: 10,
  activeUsers: 2,
};

export const RULES = {
  minEvidences: 2,
  maxEvidences: 5,
  maxGpsErrorM: 500,
  requireLocationToStart: false,
  requireLocationToComplete: false,
  autoResolveRequest: true,
  autoApproveEvidence: true,
};

const MEMBERS = {
  items: [
    {
      userId: 'u2',
      email: 'luis@demo.local',
      firstName: 'Luis',
      lastName: 'Paz',
      status: 'active',
      roleCode: 'employee',
      roleName: 'Colaborador',
      manageable: true,
    },
  ],
};

const RESPONSES: Record<string, unknown> = {
  '/me': ME,
  '/settings/organization': ORGANIZATION,
  '/settings/operations': RULES,
  '/me/preferences': {
    locale: 'es-CO',
    timezone: 'America/Bogota',
    dateFormat: 'DD/MM/YYYY',
    notifications: { assignments: { email: false, push: true } },
  },
  '/settings/permissions': {
    modules: [
      {
        code: 'reports',
        name: 'Informes',
        description: 'Avance y exportación',
        permissions: [
          { code: 'reports:read', name: 'Ver informes' },
          { code: 'reports:export', name: 'Exportar informes' },
        ],
      },
    ],
    roles: [
      { code: 'tenant_admin', name: 'Administrador', editable: false, custom: false, permissions: ['reports:read', 'reports:export'] },
      { code: 'employee', name: 'Colaborador', editable: true, custom: false, permissions: [] },
    ],
  },
  '/auth/sessions': [],
  '/auth/2fa': { enabled: false, recoveryCodesLeft: 0 },
  '/users': MEMBERS,
  '/settings/appearance': { primaryColor: null, themeMode: 'system' },
  '/settings/reports': {
    header: 'Control operativo',
    footer: '',
    showLogo: true,
    signatures: ['Elaboró'],
    photosPerAssignment: 4,
    onlyApprovedEvidence: false,
    sections: {
      weekly_progress: ['summary'],
      monthly_executive: ['summary'],
      quality_audit: ['summary'],
      evidence_summary: ['summary', 'evidences'],
    },
    schedules: {
      weekly_progress: { frequency: 'off', day: 1, format: 'PDF', perProject: false },
      monthly_executive: { frequency: 'off', day: 1, format: 'PDF', perProject: false },
      quality_audit: { frequency: 'off', day: 1, format: 'PDF', perProject: false },
      evidence_summary: { frequency: 'off', day: 1, format: 'PDF', perProject: false },
    },
  },
  '/users/roles': [
    { code: 'employee', name: 'Colaborador', description: null },
    { code: 'team_lead', name: 'Líder de equipo', description: null },
  ],
  '/users/invitations': [{ id: 'inv-1' }],
};

/** Servidor y servicios de sesión de mentira para las pantallas de cuenta. */
export function provideSettingsFakes(permissions: readonly string[]) {
  const api = {
    get: vi.fn((path: string) => of(RESPONSES[path])),
    patch: vi.fn((_: string, body: object) => of({ ...ME, ...body })),
    put: vi.fn((path: string, body: object) =>
      of(path === '/settings/organization' ? { ...ORGANIZATION, ...body } : body),
    ),
    post: vi.fn(() => of({ emailSent: true })),
    delete: vi.fn(() => of(undefined)),
  };
  const auth = { changePassword: vi.fn(() => of({})), loadSessionContext: vi.fn(() => of({})) };
  const notifications = { push: vi.fn() };
  const tenant = {
    updateTenantIdentity: vi.fn(),
    updateAppearance: vi.fn(),
    tenant: () => ({ name: 'Empresa Demo' }),
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ApiService, useValue: api },
      { provide: PushNotificationsService, useValue: { state: () => 'off', enable: vi.fn() } },
      { provide: AuthService, useValue: auth },
      { provide: NotificationService, useValue: notifications },
      { provide: TenantService, useValue: tenant },
      { provide: ThemeService, useValue: fakeThemeService() },
      { provide: SessionService, useValue: { user: () => null, patchTenant: vi.fn() } },
      { provide: StorageService, useValue: { read: () => null, write: () => undefined } },
      { provide: PermissionService, useValue: { hasBackendPermission: (p: string) => permissions.includes(p) } },
    ],
  });
  return { api, auth, notifications, tenant };
}

/** Tema de mentira: la persona no eligió el suyo y su equipo está en claro. */
export function fakeThemeService() {
  return {
    isDark: signal(false),
    themeMode: signal('light'),
    hasPreference: signal(false),
    clearPreference: vi.fn(),
  };
}

export const ALL_PERMISSIONS = [
  'settings:read',
  'settings:update',
  'users:read',
  'users:create',
  'users:update',
  'users:assign-role',
];
