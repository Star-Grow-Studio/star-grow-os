import { Injectable, computed, inject, signal } from '@angular/core';
import { StorageService } from '@core/storage/services/storage.service';
import { NotificationService } from '@core/notifications/services/notification.service';
import { TenantService } from '@core/tenant/services/tenant.service';

import {
  DEFAULT_ORGANIZATION_LOGO,
  type DeviceSession,
  type NotificationChannelPreference,
  type OrganizationMember,
  type OrganizationProfile,
  type RegionalPreferences,
  type RoleCardItem,
  type RoleModulePermission,
  type SecuritySettings,
  type SettingsTab,
  type UserProfile,
} from '../models/settings.model';
import {
  INITIAL_NOTIFICATION_CHANNELS,
  INITIAL_ORGANIZATION_PROFILE,
  INITIAL_PERMISSIONS_MATRIX,
  INITIAL_REGIONAL_PREFERENCES,
  INITIAL_ROLES_LIST,
  INITIAL_SECURITY_SETTINGS,
  INITIAL_USER_PROFILE,
} from '../models/settings-seed.data';

const STORAGE_KEYS = {
  PROFILE: 'opera_settings_profile_v1',
  SECURITY: 'opera_settings_security_v1',
  PREFERENCES: 'opera_settings_preferences_v1',
  CHANNELS: 'opera_settings_channels_v1',
  ORGANIZATION: 'opera_settings_org_v1',
  ROLES: 'opera_settings_roles_v1',
  PERMISSIONS: 'opera_settings_permissions_v1',
};

@Injectable({
  providedIn: 'root',
})
export class SettingsService {
  private readonly storageService: StorageService;
  private readonly notificationService: NotificationService;
  private readonly tenantService?: TenantService;

  readonly activeTab = signal<SettingsTab>('perfil');

  // Datasets
  readonly profile = signal<UserProfile>(INITIAL_USER_PROFILE);
  readonly security = signal<SecuritySettings>(INITIAL_SECURITY_SETTINGS);
  readonly preferences = signal<RegionalPreferences>(INITIAL_REGIONAL_PREFERENCES);
  readonly notificationChannels = signal<NotificationChannelPreference[]>(INITIAL_NOTIFICATION_CHANNELS);
  readonly organization = signal<OrganizationProfile>(INITIAL_ORGANIZATION_PROFILE);
  readonly roles = signal<RoleCardItem[]>(INITIAL_ROLES_LIST);
  readonly permissionsMatrix = signal<RoleModulePermission[]>(INITIAL_PERMISSIONS_MATRIX);

  // Computeds
  readonly totalLicenses = computed(() => this.organization().totalLicenses);
  readonly activeLicenses = computed(() => this.organization().activeLicenses);
  readonly availableLicenses = computed(() => Math.max(0, this.totalLicenses() - this.activeLicenses()));

  constructor(
    storageService?: StorageService,
    notificationService?: NotificationService,
    tenantService?: TenantService,
  ) {
    if (storageService) {
      this.storageService = storageService;
    } else {
      try {
        this.storageService = inject(StorageService);
      } catch {
        this.storageService = {
          read: <T>(_: string): T | null => null,
          write: <T>(_: string, __: T): void => {},
        } as StorageService;
      }
    }

    if (notificationService) {
      this.notificationService = notificationService;
    } else {
      try {
        this.notificationService = inject(NotificationService);
      } catch {
        this.notificationService = {
          push: (_: unknown) => '',
        } as unknown as NotificationService;
      }
    }

    if (tenantService) {
      this.tenantService = tenantService;
    } else {
      try {
        this.tenantService = inject(TenantService);
      } catch {
        this.tenantService = undefined;
      }
    }

    this.loadPersistedData();
  }

  setActiveTab(tab: SettingsTab): void {
    this.activeTab.set(tab);
  }

  // --- Perfil ---
  updateProfile(data: Partial<UserProfile>): boolean {
    const current = this.profile();
    const updated: UserProfile = { ...current, ...data };
    this.profile.set(updated);
    this.persist(STORAGE_KEYS.PROFILE, updated);
    this.notificationService.push({
      severity: 'success',
      title: 'Perfil actualizado',
      message: 'Los datos personales han sido guardados correctamente.',
    });
    return true;
  }

  updateAvatar(avatarUrl: string): void {
    this.updateProfile({ avatarUrl });
  }

  removeAvatar(): void {
    this.updateProfile({ avatarUrl: '' });
  }

  // --- Seguridad ---
  updatePassword(currentPass: string, newPass: string, confirmPass: string): { success: boolean; error?: string } {
    if (!currentPass || !newPass || !confirmPass) {
      const errorMsg = 'Por favor completa todos los campos de contraseña.';
      this.notificationService.push({
        severity: 'error',
        title: 'Error de validación',
        message: errorMsg,
      });
      return { success: false, error: errorMsg };
    }

    if (newPass.length < 8) {
      const errorMsg = 'La nueva contraseña debe tener como mínimo 8 caracteres.';
      this.notificationService.push({
        severity: 'error',
        title: 'Contraseña insegura',
        message: errorMsg,
      });
      return { success: false, error: errorMsg };
    }

    if (newPass !== confirmPass) {
      const errorMsg = 'La confirmación no coincide con la nueva contraseña.';
      this.notificationService.push({
        severity: 'error',
        title: 'Las contraseñas no coinciden',
        message: errorMsg,
      });
      return { success: false, error: errorMsg };
    }

    this.notificationService.push({
      severity: 'success',
      title: 'Contraseña actualizada',
      message: 'Tu contraseña de acceso ha sido cambiada con éxito.',
    });
    return { success: true };
  }

  toggle2FA(): void {
    const current = this.security();
    const newState = !current.twoFactorEnabled;
    const updated: SecuritySettings = {
      ...current,
      twoFactorEnabled: newState,
    };
    this.security.set(updated);
    this.persist(STORAGE_KEYS.SECURITY, updated);

    this.notificationService.push({
      severity: newState ? 'success' : 'warning',
      title: newState ? '2FA Activado' : '2FA Desactivado',
      message: newState
        ? 'La autenticación de dos factores está ahora activa.'
        : 'Has desactivado la autenticación de dos factores.',
    });
  }

  terminateSession(sessionId: string): void {
    const current = this.security();
    const target = current.activeSessions.find((s) => s.id === sessionId);
    if (!target || target.isCurrent) return;

    const filtered = current.activeSessions.filter((s) => s.id !== sessionId);
    const updated: SecuritySettings = {
      ...current,
      activeSessions: filtered,
    };
    this.security.set(updated);
    this.persist(STORAGE_KEYS.SECURITY, updated);

    this.notificationService.push({
      severity: 'info',
      title: 'Sesión finalizada',
      message: `Se cerró la sesión del dispositivo ${target.deviceName}.`,
    });
  }

  terminateOtherSessions(): void {
    const current = this.security();
    const onlyCurrent = current.activeSessions.filter((s) => s.isCurrent);
    const updated: SecuritySettings = {
      ...current,
      activeSessions: onlyCurrent,
    };
    this.security.set(updated);
    this.persist(STORAGE_KEYS.SECURITY, updated);

    this.notificationService.push({
      severity: 'info',
      title: 'Sesiones cerradas',
      message: 'Se han cerrado todas las sesiones en otros dispositivos.',
    });
  }

  // --- Preferencias y Notificaciones ---
  updatePreferences(data: Partial<RegionalPreferences>): void {
    const current = this.preferences();
    const updated: RegionalPreferences = { ...current, ...data };
    this.preferences.set(updated);
    this.persist(STORAGE_KEYS.PREFERENCES, updated);
  }

  toggleNotificationChannel(id: string, channel: 'email' | 'inApp'): void {
    const channels = this.notificationChannels().map((ch) => {
      if (ch.id === id) {
        return {
          ...ch,
          [channel]: !ch[channel],
        };
      }
      return ch;
    });
    this.notificationChannels.set(channels);
    this.persist(STORAGE_KEYS.CHANNELS, channels);
  }

  saveAllPreferences(): void {
    this.persist(STORAGE_KEYS.PREFERENCES, this.preferences());
    this.persist(STORAGE_KEYS.CHANNELS, this.notificationChannels());

    this.notificationService.push({
      severity: 'success',
      title: 'Preferencias guardadas',
      message: 'Tus preferencias regionales y de alertas se actualizaron.',
    });
  }

  resetPreferences(): void {
    this.preferences.set(INITIAL_REGIONAL_PREFERENCES);
    this.notificationChannels.set(INITIAL_NOTIFICATION_CHANNELS);
    this.persist(STORAGE_KEYS.PREFERENCES, INITIAL_REGIONAL_PREFERENCES);
    this.persist(STORAGE_KEYS.CHANNELS, INITIAL_NOTIFICATION_CHANNELS);

    this.notificationService.push({
      severity: 'info',
      title: 'Valores restablecidos',
      message: 'Se han reestablecido los valores predeterminados de la plataforma.',
    });
  }

  // --- Organización ---
  updateOrganization(data: Partial<OrganizationProfile>): boolean {
    const current = this.organization();
    const updated: OrganizationProfile = { ...current, ...data };
    this.organization.set(updated);
    this.persist(STORAGE_KEYS.ORGANIZATION, updated);

    // Sincronizar reactivamente con TenantService para reflejar logotipo y razón social en el sidebar
    if (this.tenantService) {
      const companyName = data.name ?? updated.name;
      const logoUrl = data.logoUrl !== undefined ? data.logoUrl : updated.logoUrl;
      this.tenantService.updateTenantIdentity(companyName, logoUrl);
    }

    this.notificationService.push({
      severity: 'success',
      title: 'Organización guardada',
      message: 'Los datos corporativos se han guardado correctamente.',
    });
    return true;
  }

  loadDefaultLogo(): void {
    const current = this.organization();
    this.updateOrganization({
      logoUrl: DEFAULT_ORGANIZATION_LOGO,
      name: current.name,
    });
  }

  removeLogo(): void {
    const current = this.organization();
    this.updateOrganization({
      logoUrl: '',
      name: current.name,
    });
  }

  inviteMember(name: string, email: string, role: string): boolean {
    if (!email) {
      this.notificationService.push({
        severity: 'error',
        title: 'Correo requerido',
        message: 'Debes ingresar un correo electrónico corporativo válido.',
      });
      return false;
    }

    const current = this.organization();
    const initials = name
      .split(' ')
      .map((part) => part[0])
      .slice(0, 2)
      .join('')
      .toUpperCase() || 'MB';

    const newMember: OrganizationMember = {
      id: `mem-${Date.now()}`,
      name: name || email,
      email,
      role: role || 'Colaborador técnico',
      initials,
    };

    const updatedMembers = [...current.members, newMember];
    const updated: OrganizationProfile = {
      ...current,
      members: updatedMembers,
      activeLicenses: Math.min(current.totalLicenses, current.activeLicenses + 1),
      pendingInvitations: current.pendingInvitations + 1,
    };

    this.organization.set(updated);
    this.persist(STORAGE_KEYS.ORGANIZATION, updated);
    this.syncRoleCounts(updatedMembers);

    this.notificationService.push({
      severity: 'success',
      title: 'Invitación enviada',
      message: `Se ha enviado el enlace de acceso a ${email}.`,
    });
    return true;
  }

  removeMember(memberId: string): void {
    const current = this.organization();
    const filtered = current.members.filter((m) => m.id !== memberId);
    const updated: OrganizationProfile = {
      ...current,
      members: filtered,
      activeLicenses: Math.max(1, current.activeLicenses - 1),
    };
    this.organization.set(updated);
    this.persist(STORAGE_KEYS.ORGANIZATION, updated);
    this.syncRoleCounts(filtered);

    this.notificationService.push({
      severity: 'info',
      title: 'Miembro retirado',
      message: 'El miembro ha sido desvinculado de la organización.',
    });
  }

  resendPendingInvitations(): void {
    this.notificationService.push({
      severity: 'success',
      title: 'Invitaciones reenviadas',
      message: `Se reenviaron ${this.organization().pendingInvitations} invitaciones pendientes por correo.`,
    });
  }

  revokePendingInvitations(): void {
    const current = this.organization();
    const updated: OrganizationProfile = {
      ...current,
      pendingInvitations: 0,
    };
    this.organization.set(updated);
    this.persist(STORAGE_KEYS.ORGANIZATION, updated);

    this.notificationService.push({
      severity: 'info',
      title: 'Invitaciones revocadas',
      message: 'Se han anulado los enlaces de invitación pendientes.',
    });
  }

  // --- Roles y permisos ---
  /**
   * Reasigna el rol a un colaborador del tenant.
   * Actualiza el perfil de miembros, sincroniza los conteos de cada rol y notifica.
   */
  updateMemberRole(memberId: string, newRole: string): boolean {
    const current = this.organization();
    const memberIndex = current.members.findIndex((m) => m.id === memberId);
    if (memberIndex === -1) {
      return false;
    }

    const member = current.members[memberIndex];
    if (member.role === newRole) {
      return true;
    }

    const updatedMembers = current.members.map((m) =>
      m.id === memberId ? { ...m, role: newRole } : m,
    );

    const updated: OrganizationProfile = {
      ...current,
      members: updatedMembers,
    };

    this.organization.set(updated);
    this.persist(STORAGE_KEYS.ORGANIZATION, updated);
    this.syncRoleCounts(updatedMembers);

    this.notificationService.push({
      severity: 'success',
      title: 'Rol actualizado',
      message: `Se ha asignado el rol "${newRole}" a ${member.name}.`,
    });
    return true;
  }

  /** Sincroniza dinámicamente los contadores de las tarjetas de rol con base en los miembros reales */
  syncRoleCounts(members: readonly OrganizationMember[]): void {
    const currentRoles = this.roles();
    const updatedRoles = currentRoles.map((role) => {
      let count = 0;
      if (role.id === 'admin') {
        count = members.filter((m) => m.role === 'Administrador general').length;
      } else if (role.id === 'coordinator') {
        count = members.filter(
          (m) => m.role === 'Coordinador de Proyectos' || m.role === 'Coordinador de Obra',
        ).length;
      } else if (role.id === 'collaborator') {
        count = members.filter(
          (m) => m.role === 'Colaborador técnico' || m.role === 'Colaborador especialista',
        ).length;
      } else {
        count = members.filter((m) => m.role === role.name).length;
      }
      return {
        ...role,
        name: role.id === 'coordinator' && role.name === 'Coordinador de Obra' ? 'Coordinador de Proyectos' : role.name,
        memberCount: count,
      };
    });

    this.roles.set(updatedRoles);
    this.persist(STORAGE_KEYS.ROLES, updatedRoles);
  }

  // --- Helpers de persistencia ---
  private loadPersistedData(): void {
    const savedProfile = this.storageService.read<UserProfile>(STORAGE_KEYS.PROFILE);
    if (savedProfile) {
      this.profile.set({
        ...savedProfile,
        roleTitle: savedProfile.roleTitle === 'Coordinador de Obra' ? 'Coordinador de Proyectos' : savedProfile.roleTitle,
      });
    }

    const savedSecurity = this.storageService.read<SecuritySettings>(STORAGE_KEYS.SECURITY);
    if (savedSecurity) this.security.set(savedSecurity);

    const savedPrefs = this.storageService.read<RegionalPreferences>(STORAGE_KEYS.PREFERENCES);
    if (savedPrefs) this.preferences.set(savedPrefs);

    const savedChannels = this.storageService.read<NotificationChannelPreference[]>(STORAGE_KEYS.CHANNELS);
    if (savedChannels) this.notificationChannels.set(savedChannels);

    const savedOrg = this.storageService.read<OrganizationProfile>(STORAGE_KEYS.ORGANIZATION);
    if (savedOrg) {
      const sanitizedMembers = savedOrg.members?.map((m) => ({
        ...m,
        role: m.role === 'Coordinador de Obra' ? 'Coordinador de Proyectos' : m.role,
      })) ?? savedOrg.members;
      const sanitizedOrg = { ...savedOrg, members: sanitizedMembers };
      this.organization.set(sanitizedOrg);
      if (this.tenantService) {
        this.tenantService.updateTenantIdentity(savedOrg.name, savedOrg.logoUrl);
      }
    }

    const savedRoles = this.storageService.read<RoleCardItem[]>(STORAGE_KEYS.ROLES);
    if (savedRoles) {
      const sanitizedRoles = savedRoles.map((r) => ({
        ...r,
        name: r.name === 'Coordinador de Obra' ? 'Coordinador de Proyectos' : r.name,
      }));
      this.roles.set(sanitizedRoles);
    } else {
      this.syncRoleCounts(this.organization().members);
    }
  }

  private persist<T>(key: string, value: T): void {
    try {
      this.storageService.write(key, value);
    } catch {
      // noop
    }
  }
}
