import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, forkJoin, map, of, tap } from 'rxjs';

import { AuthService } from '@core/auth/services/auth.service';
import { ApiService } from '@core/http/api.service';
import { NotificationService } from '@core/notifications/services/notification.service';
import { PermissionService } from '@core/permissions/services/permission.service';
import { StorageService } from '@core/storage/services/storage.service';
import { TenantService } from '@core/tenant/services/tenant.service';
import { isAppError } from '@shared/models/app-error.model';

import type {
  NotificationChannelPreference,
  OperationRules,
  OrganizationMember,
  OrganizationProfile,
  RegionalPreferences,
  RoleCardItem,
  RoleModulePermission,
  SecuritySettings,
  SettingsTab,
  UserProfile,
} from '../models/settings.model';
import {
  INITIAL_NOTIFICATION_CHANNELS,
  INITIAL_ORGANIZATION_PROFILE,
  INITIAL_PERMISSIONS_MATRIX,
  INITIAL_REGIONAL_PREFERENCES,
  INITIAL_SECURITY_SETTINGS,
  INITIAL_USER_PROFILE,
} from '../models/settings-seed.data';

/** Solo lo que todavía no guarda el servidor: preferencias personales de este navegador. */
const STORAGE_KEYS = {
  PREFERENCES: 'opera_settings_preferences_v1',
  CHANNELS: 'opera_settings_channels_v1',
};

const SILENT = { silentError: true } as const;
const MIN_PASSWORD_LENGTH = 10;

interface MeResponse {
  readonly id: string;
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly phone: string | null;
  readonly jobTitle: string | null;
  readonly specialty: string | null;
  readonly location: string | null;
  readonly avatarUrl: string | null;
  readonly joinedAt: string;
  readonly role: { readonly name: string } | null;
}

interface OrganizationResponse {
  readonly name: string;
  readonly taxId: string | null;
  readonly registryNumber: string | null;
  readonly contactEmail: string | null;
  readonly phone: string | null;
  readonly address: string | null;
  readonly city: string | null;
  readonly logoUrl: string | null;
  readonly planName: string;
  readonly maxUsers: number;
  readonly activeUsers: number;
}

interface MemberResponse {
  readonly userId: string;
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly status: 'active' | 'inactive';
  readonly roleCode: string;
  readonly roleName: string;
  readonly manageable: boolean;
}

interface RoleResponse {
  readonly code: string;
  readonly name: string;
  readonly description: string | null;
}

const ROLE_VARIANTS: Record<string, RoleCardItem['badgeVariant']> = {
  tenant_admin: 'primary',
  team_lead: 'info',
};

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly notifications = inject(NotificationService);
  private readonly permissions = inject(PermissionService);
  private readonly storage = inject(StorageService);
  private readonly tenant = inject(TenantService);

  readonly activeTab = signal<SettingsTab>('perfil');

  readonly profile = signal<UserProfile>(INITIAL_USER_PROFILE);
  readonly security = signal<SecuritySettings>(INITIAL_SECURITY_SETTINGS);
  readonly preferences = signal<RegionalPreferences>(INITIAL_REGIONAL_PREFERENCES);
  readonly notificationChannels = signal<NotificationChannelPreference[]>(INITIAL_NOTIFICATION_CHANNELS);
  readonly organization = signal<OrganizationProfile>(INITIAL_ORGANIZATION_PROFILE);
  readonly rules = signal<OperationRules | null>(null);
  readonly permissionsMatrix = signal<RoleModulePermission[]>(INITIAL_PERMISSIONS_MATRIX);
  private readonly assignableRoles = signal<readonly RoleResponse[]>([]);
  private readonly invitationIds = signal<readonly string[]>([]);

  readonly canReadSettings = computed(() => this.permissions.hasBackendPermission('settings:read'));
  readonly canEditSettings = computed(() => this.permissions.hasBackendPermission('settings:update'));
  readonly canReadUsers = computed(() => this.permissions.hasBackendPermission('users:read'));
  readonly canInvite = computed(() => this.permissions.hasBackendPermission('users:create'));
  readonly canAssignRoles = computed(() => this.permissions.hasBackendPermission('users:assign-role'));
  readonly canUpdateUsers = computed(() => this.permissions.hasBackendPermission('users:update'));

  readonly totalLicenses = computed(() => this.organization().totalLicenses);
  readonly activeLicenses = computed(() => this.organization().activeLicenses);
  readonly availableLicenses = computed(() => Math.max(0, this.totalLicenses() - this.activeLicenses()));

  readonly roleOptions = computed(() => this.assignableRoles().map((r) => ({ value: r.code, label: r.name })));
  readonly roles = computed<readonly RoleCardItem[]>(() =>
    this.assignableRoles().map((role) => ({
      id: role.code,
      name: role.name,
      description: role.description ?? '',
      badgeVariant: ROLE_VARIANTS[role.code] ?? 'neutral',
      memberCount: this.organization().members.filter((m) => m.roleCode === role.code).length,
    })),
  );

  constructor() {
    const preferences = this.storage.read<RegionalPreferences>(STORAGE_KEYS.PREFERENCES);
    if (preferences) this.preferences.set(preferences);
    const channels = this.storage.read<NotificationChannelPreference[]>(STORAGE_KEYS.CHANNELS);
    if (channels) this.notificationChannels.set(channels);
  }

  setActiveTab(tab: SettingsTab): void {
    this.activeTab.set(tab);
  }

  // --- Carga ---
  loadProfile(): Observable<boolean> {
    return this.attempt(
      this.api.get<MeResponse>('/me', SILENT).pipe(tap((me) => this.applyProfile(me))),
      'No se pudo cargar tu perfil',
    );
  }

  loadOrganization(): Observable<boolean> {
    if (!this.canReadSettings()) return of(false);
    return this.attempt(
      this.api
        .get<OrganizationResponse>('/settings/organization', SILENT)
        .pipe(tap((data) => this.applyOrganization(data))),
      'No se pudo cargar la organización',
    );
  }

  loadRules(): Observable<boolean> {
    if (!this.canReadSettings()) return of(false);
    return this.attempt(
      this.api.get<OperationRules>('/settings/operations', SILENT).pipe(tap((rules) => this.rules.set(rules))),
      'No se pudieron cargar las reglas',
    );
  }

  loadMembers(): Observable<boolean> {
    if (!this.canReadUsers()) return of(false);
    return this.attempt(
      forkJoin({
        members: this.api.get<{ items: MemberResponse[] }>('/users', { ...SILENT, params: { limit: 100 } }),
        roles: this.api.get<RoleResponse[]>('/users/roles', SILENT),
        invitations: this.api.get<{ id: string }[]>('/users/invitations', SILENT),
      }).pipe(
        tap(({ members, roles, invitations }) => {
          this.assignableRoles.set(roles);
          this.invitationIds.set(invitations.map((i) => i.id));
          this.organization.update((org) => ({
            ...org,
            // Los retirados dejan de listarse; su historial se conserva en el servidor.
            members: members.items.filter((m) => m.status === 'active').map((m) => this.toMember(m)),
            pendingInvitations: invitations.length,
          }));
        }),
      ),
      'No se pudieron cargar los miembros',
    );
  }

  // --- Perfil ---
  updateProfile(data: Partial<UserProfile>): Observable<boolean> {
    const next = { ...this.profile(), ...data };
    return this.attempt(
      this.api
        .patch<MeResponse>(
          '/me',
          {
            firstName: next.firstName,
            lastName: next.lastName,
            phone: next.phone,
            jobTitle: next.roleTitle,
            specialty: next.specialty,
            location: next.location,
            // Solo viaja la foto cuando cambia.
            ...(data.avatarUrl === undefined ? {} : { avatarUrl: data.avatarUrl }),
          },
          SILENT,
        )
        .pipe(
          tap((me) => {
            this.applyProfile(me);
            // El nombre del encabezado sale de la sesión.
            this.auth.loadSessionContext().subscribe({ error: () => undefined });
          }),
        ),
      'No se pudo guardar tu perfil',
      { title: 'Perfil actualizado', message: 'Tus datos se guardaron.' },
    );
  }

  updateAvatar(avatarUrl: string): Observable<boolean> {
    return this.updateProfile({ avatarUrl });
  }

  removeAvatar(): Observable<boolean> {
    return this.updateProfile({ avatarUrl: '' });
  }

  // --- Seguridad ---
  updatePassword(currentPassword: string, newPassword: string, confirm: string): Observable<boolean> {
    const problem =
      !currentPassword || !newPassword || !confirm
        ? 'Completa los tres campos de contraseña.'
        : newPassword.length < MIN_PASSWORD_LENGTH
          ? `La nueva contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`
          : newPassword !== confirm
            ? 'La confirmación no coincide con la nueva contraseña.'
            : null;
    if (problem) {
      this.notifications.push({ severity: 'error', title: 'Revisa la contraseña', message: problem });
      return of(false);
    }
    return this.attempt(
      this.auth.changePassword({ currentPassword, newPassword }),
      'No se pudo cambiar la contraseña',
      { title: 'Contraseña actualizada', message: 'Tu contraseña se cambió correctamente.' },
    );
  }

  // --- Preferencias (aún locales) ---
  updatePreferences(data: Partial<RegionalPreferences>): void {
    this.preferences.update((current) => ({ ...current, ...data }));
    this.storage.write(STORAGE_KEYS.PREFERENCES, this.preferences());
  }

  toggleNotificationChannel(id: string, channel: 'email' | 'inApp'): void {
    this.notificationChannels.update((list) =>
      list.map((c) => (c.id === id ? { ...c, [channel]: !c[channel] } : c)),
    );
    this.storage.write(STORAGE_KEYS.CHANNELS, this.notificationChannels());
  }

  saveAllPreferences(): void {
    this.storage.write(STORAGE_KEYS.PREFERENCES, this.preferences());
    this.storage.write(STORAGE_KEYS.CHANNELS, this.notificationChannels());
    this.notifications.push({
      severity: 'success',
      title: 'Preferencias guardadas',
      message: 'Se guardaron en este navegador.',
    });
  }

  resetPreferences(): void {
    this.preferences.set(INITIAL_REGIONAL_PREFERENCES);
    this.notificationChannels.set(INITIAL_NOTIFICATION_CHANNELS);
    this.saveAllPreferences();
  }

  // --- Organización ---
  updateOrganization(data: Partial<OrganizationProfile>): Observable<boolean> {
    const next = { ...this.organization(), ...data };
    return this.attempt(
      this.api
        .put<OrganizationResponse>(
          '/settings/organization',
          {
            name: next.name,
            taxId: next.nit,
            registryNumber: next.rut,
            contactEmail: next.email,
            phone: next.phone,
            address: next.address,
            city: next.countryCity,
            ...(data.logoUrl === undefined ? {} : { logoUrl: data.logoUrl }),
          },
          SILENT,
        )
        .pipe(
          tap((saved) => {
            this.applyOrganization(saved);
            this.tenant.updateTenantIdentity(saved.name, saved.logoUrl ?? '');
          }),
        ),
      'No se pudo guardar la organización',
      { title: 'Organización guardada', message: 'Los datos corporativos se guardaron.' },
    );
  }

  removeLogo(): Observable<boolean> {
    return this.updateOrganization({ logoUrl: '' });
  }

  // --- Reglas de operación ---
  updateRules(rules: OperationRules): Observable<boolean> {
    return this.attempt(
      this.api
        .put<OperationRules>('/settings/operations', rules, SILENT)
        .pipe(tap((saved) => this.rules.set(saved))),
      'No se pudieron guardar las reglas',
      { title: 'Reglas guardadas', message: 'Se aplican desde ya a las asignaciones.' },
    );
  }

  // --- Miembros ---
  inviteMember(email: string, roleCode: string): Observable<boolean> {
    if (!email.trim() || !roleCode) {
      this.notifications.push({
        severity: 'error',
        title: 'Faltan datos',
        message: 'Escribe el correo y elige un rol.',
      });
      return of(false);
    }
    return this.reloadAfter(
      this.api.post<{ emailSent: boolean }>('/users/invitations', { email: email.trim(), roleCode }, SILENT).pipe(
        tap(({ emailSent }) =>
          this.notifications.push(
            emailSent
              ? { severity: 'success', title: 'Invitación enviada', message: `Enviamos el enlace a ${email}.` }
              : {
                  severity: 'warning',
                  title: 'Invitación creada',
                  message: 'No se pudo enviar el correo; usa «Reenviar enlaces».',
                },
          ),
        ),
      ),
      'No se pudo invitar',
    );
  }

  updateMemberRole(userId: string, roleCode: string): Observable<boolean> {
    return this.reloadAfter(
      this.api.put(`/users/${encodeURIComponent(userId)}/role`, { roleCode }, SILENT),
      'No se pudo cambiar el rol',
      { title: 'Rol actualizado', message: 'El cambio aplica en su próxima acción.' },
    );
  }

  deactivateMember(userId: string): Observable<boolean> {
    return this.reloadAfter(
      this.api.post(`/users/${encodeURIComponent(userId)}/deactivate`, {}, SILENT),
      'No se pudo retirar',
      { title: 'Miembro retirado', message: 'Ya no puede ingresar; su historial se conserva.' },
    );
  }

  resendPendingInvitations(): Observable<boolean> {
    const ids = this.invitationIds();
    if (!ids.length) return of(false);
    return this.reloadAfter(
      forkJoin(ids.map((id) => this.api.post(`/users/invitations/${id}/resend`, {}, SILENT))),
      'No se pudieron reenviar',
      { title: 'Invitaciones reenviadas', message: `Se reenviaron ${ids.length}.` },
    );
  }

  revokePendingInvitations(): Observable<boolean> {
    const ids = this.invitationIds();
    if (!ids.length) return of(false);
    return this.reloadAfter(
      forkJoin(ids.map((id) => this.api.delete(`/users/invitations/${id}`, SILENT))),
      'No se pudieron revocar',
      { title: 'Invitaciones revocadas', message: 'Los enlaces pendientes dejaron de funcionar.' },
    );
  }

  // --- Apoyo ---
  private reloadAfter(
    action: Observable<unknown>,
    failure: string,
    success?: { title: string; message: string },
  ): Observable<boolean> {
    return this.attempt(
      action.pipe(tap(() => this.loadMembers().subscribe())),
      failure,
      success,
    );
  }

  /** Avisa el resultado y lo resume en un booleano: nunca falla hacia la pantalla. */
  private attempt(
    action: Observable<unknown>,
    failure: string,
    success?: { title: string; message: string },
  ): Observable<boolean> {
    return action.pipe(
      map(() => true),
      tap(() => success && this.notifications.push({ severity: 'success', ...success })),
      catchError((error: unknown) => {
        this.notifications.push({
          severity: 'error',
          title: failure,
          message: isAppError(error) ? error.userMessage : 'Inténtalo nuevamente.',
        });
        return of(false);
      }),
    );
  }

  private applyProfile(me: MeResponse): void {
    this.profile.set({
      id: me.id,
      firstName: me.firstName,
      lastName: me.lastName,
      email: me.email,
      roleTitle: me.jobTitle ?? '',
      specialty: me.specialty ?? '',
      phone: me.phone ?? '',
      location: me.location ?? '',
      avatarUrl: me.avatarUrl ?? '',
      status: 'active',
      roleName: me.role?.name ?? '',
      joinDate: new Date(me.joinedAt).toLocaleDateString('es-CO', { dateStyle: 'long' }),
      userIdCode: me.id,
    });
  }

  private applyOrganization(data: OrganizationResponse): void {
    this.organization.update((current) => ({
      ...current,
      name: data.name,
      nit: data.taxId ?? '',
      rut: data.registryNumber ?? '',
      email: data.contactEmail ?? '',
      phone: data.phone ?? '',
      address: data.address ?? '',
      countryCity: data.city ?? '',
      logoUrl: data.logoUrl ?? '',
      planName: data.planName,
      totalLicenses: data.maxUsers,
      activeLicenses: data.activeUsers,
    }));
  }

  private toMember(m: MemberResponse): OrganizationMember {
    const name = `${m.firstName} ${m.lastName}`.trim() || m.email;
    return {
      id: m.userId,
      name,
      email: m.email,
      role: m.roleName,
      roleCode: m.roleCode,
      status: m.status,
      manageable: m.manageable,
      initials: name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase(),
    };
  }
}
