import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import {
  AvatarComponent,
  BadgeComponent,
  ButtonComponent,
  CardComponent,
  IconComponent,
  InputFieldComponent,
  SegmentedComponent,
  SelectComponent,
  SwitchComponent,
  type SegmentedOption,
  type SelectOption,
} from '@shared/components';
import { TenantService } from '@core/tenant/services/tenant.service';

import { SettingsService } from '../../services/settings.service';
import {
  DEFAULT_ORGANIZATION_LOGO,
  SETTINGS_TABS,
  type DeviceSession,
  type NotificationChannelPreference,
  type OrganizationMember,
  type OrganizationProfile,
  type RegionalPreferences,
  type RoleCardItem,
  type RoleModulePermission,
  type SettingsTab,
  type SettingsTabItem,
  type UserProfile,
} from '../../models/settings.model';

@Component({
  selector: 'sg-settings-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IconComponent,
    BadgeComponent,
    ButtonComponent,
    CardComponent,
    InputFieldComponent,
    SegmentedComponent,
    SelectComponent,
    SwitchComponent,
    AvatarComponent,
  ],
  templateUrl: './settings.page.html',
  styleUrl: './settings.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsPage {
  readonly settingsService: SettingsService;
  private readonly tenantService?: TenantService;

  readonly tabs: readonly SettingsTabItem[] = SETTINGS_TABS;

  readonly tabOptions: readonly SegmentedOption[] = SETTINGS_TABS.map((t) => ({
    value: t.id,
    label: t.label,
    icon: t.icon,
  }));

  // Tab select options for mobile dropdown
  readonly mobileTabOptions: SelectOption[] = SETTINGS_TABS.map((t) => ({
    value: t.id,
    label: t.label,
  }));

  // Regional options
  readonly languageOptions: SelectOption[] = [
    { value: 'es-CO', label: 'Español (Colombia)' },
    { value: 'es-MX', label: 'Español (México)' },
    { value: 'en-US', label: 'English (United States)' },
  ];

  readonly timezoneOptions: SelectOption[] = [
    { value: 'America/Bogota', label: '(GMT-05:00) Bogotá, Lima, Quito' },
    { value: 'UTC', label: '(UTC) Tiempo Universal Coordinado' },
    { value: 'America/Mexico_City', label: '(GMT-06:00) Ciudad de México' },
    { value: 'America/Santiago', label: '(GMT-04:00) Santiago de Chile' },
  ];

  readonly dateFormatOptions: SelectOption[] = [
    { value: 'DD/MM/YYYY', label: 'DD/MM/YYYY (Ej: 15/11/2026)' },
    { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD (Ej: 2026-11-15)' },
    { value: 'MM/DD/YYYY', label: 'MM/DD/YYYY (Ej: 11/15/2026)' },
  ];

  readonly roleOptions: SelectOption[] = [
    { value: 'Administrador general', label: 'Administrador general' },
    { value: 'Coordinador de Proyectos', label: 'Coordinador de Proyectos' },
    { value: 'Colaborador técnico', label: 'Colaborador técnico' },
  ];

  readonly countryCityOptions: SelectOption[] = [
    { value: 'Colombia · Bogotá D.C.', label: 'Colombia · Bogotá D.C.' },
    { value: 'Colombia · Medellín', label: 'Colombia · Medellín' },
    { value: 'Colombia · Cali', label: 'Colombia · Cali' },
    { value: 'Colombia · Barranquilla', label: 'Colombia · Barranquilla' },
  ];

  // Forms local state for editing
  profileForm = {
    firstName: '',
    lastName: '',
    email: '',
    roleTitle: '',
    specialty: '',
    phone: '',
    location: '',
  };

  passwordForm = {
    current: '',
    newPass: '',
    confirm: '',
  };

  orgForm = {
    name: '',
    nit: '',
    rut: '',
    email: '',
    phone: '',
    address: '',
    countryCity: 'Colombia · Bogotá D.C.',
  };

  preferencesForm = {
    locale: 'es-CO',
    timezone: 'America/Bogota',
    dateFormat: 'DD/MM/YYYY',
  };

  // Invite modal state
  readonly isInviteModalOpen = signal(false);
  inviteForm = {
    name: '',
    email: '',
    role: 'Colaborador técnico',
  };

  // Member management modal state
  readonly selectedMember = signal<OrganizationMember | null>(null);

  constructor(
    settingsService?: SettingsService,
    tenantService?: TenantService,
  ) {
    if (settingsService) {
      this.settingsService = settingsService;
    } else {
      try {
        this.settingsService = inject(SettingsService);
      } catch {
        this.settingsService = new SettingsService();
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

    this.resetProfileForm();
    this.resetOrgForm();
    this.resetPreferencesForm();
  }

  // --- Helpers de formularios ---
  resetProfileForm(): void {
    const p = this.settingsService.profile();
    this.profileForm = {
      firstName: p.firstName,
      lastName: p.lastName,
      email: p.email,
      roleTitle: p.roleTitle,
      specialty: p.specialty,
      phone: p.phone,
      location: p.location,
    };
  }

  resetOrgForm(): void {
    const o = this.settingsService.organization();
    this.orgForm = {
      name: o.name,
      nit: o.nit,
      rut: o.rut,
      email: o.email,
      phone: o.phone,
      address: o.address,
      countryCity: o.countryCity,
    };
  }

  resetPreferencesForm(): void {
    const pr = this.settingsService.preferences();
    this.preferencesForm = {
      locale: pr.locale,
      timezone: pr.timezone,
      dateFormat: pr.dateFormat,
    };
  }

  // --- Acciones de navegación ---
  onSelectTab(tabId: string): void {
    this.settingsService.setActiveTab(tabId as SettingsTab);
  }

  // --- Acciones de Perfil ---
  saveProfile(): void {
    this.settingsService.updateProfile({
      firstName: this.profileForm.firstName,
      lastName: this.profileForm.lastName,
      roleTitle: this.profileForm.roleTitle,
      specialty: this.profileForm.specialty,
      phone: this.profileForm.phone,
      location: this.profileForm.location,
    });
  }

  cancelProfile(): void {
    this.resetProfileForm();
  }

  onAvatarChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        if (result) {
          this.settingsService.updateAvatar(result);
        }
      };
      reader.readAsDataURL(input.files[0]);
    }
  }

  removeAvatar(): void {
    this.settingsService.removeAvatar();
  }

  copyUserId(code: string): void {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(code);
    }
  }

  // --- Acciones de Seguridad ---
  updatePassword(): void {
    const res = this.settingsService.updatePassword(
      this.passwordForm.current,
      this.passwordForm.newPass,
      this.passwordForm.confirm,
    );
    if (res.success) {
      this.passwordForm = {
        current: '',
        newPass: '',
        confirm: '',
      };
    }
  }

  toggle2FA(): void {
    this.settingsService.toggle2FA();
  }

  terminateSession(id: string): void {
    this.settingsService.terminateSession(id);
  }

  terminateOtherSessions(): void {
    this.settingsService.terminateOtherSessions();
  }

  // --- Acciones de Preferencias ---
  onRegionalChange(): void {
    this.settingsService.updatePreferences(this.preferencesForm);
  }

  toggleChannel(channelId: string, channel: 'email' | 'inApp'): void {
    this.settingsService.toggleNotificationChannel(channelId, channel);
  }

  saveAllPreferences(): void {
    this.settingsService.saveAllPreferences();
  }

  resetPreferences(): void {
    this.settingsService.resetPreferences();
    this.resetPreferencesForm();
  }

  // --- Acciones de Organización ---
  saveOrganization(): void {
    const companyName = this.orgForm.name || 'Constructora Opera S.A.S.';
    this.settingsService.updateOrganization({
      name: companyName,
      nit: this.orgForm.nit,
      rut: this.orgForm.rut,
      email: this.orgForm.email,
      phone: this.orgForm.phone,
      address: this.orgForm.address,
      countryCity: this.orgForm.countryCity,
    });
    this.tenantService?.updateTenantName(companyName);
  }

  cancelOrganization(): void {
    this.resetOrgForm();
  }

  /**
   * Carga el logotipo predeterminado oficial de la organización y actualiza
   * inmediatamente el ícono en el sidebar y el nombre de la razón social.
   */
  loadDefaultLogo(): void {
    const defaultLogo = DEFAULT_ORGANIZATION_LOGO;
    const companyName = this.orgForm.name || this.settingsService.organization().name || 'Constructora Opera S.A.S.';

    this.settingsService.updateOrganization({
      logoUrl: defaultLogo,
      name: companyName,
    });
    this.tenantService?.updateTenantIdentity(companyName, defaultLogo);
  }

  removeLogo(): void {
    this.settingsService.removeLogo();
    this.tenantService?.updateBrandingLogo('');
  }

  onLogoChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        if (result) {
          const companyName = this.orgForm.name || this.settingsService.organization().name || 'Constructora Opera S.A.S.';
          this.settingsService.updateOrganization({
            logoUrl: result,
            name: companyName,
          });
          this.tenantService?.updateTenantIdentity(companyName, result);
        }
      };
      reader.readAsDataURL(input.files[0]);
    } else {
      this.loadDefaultLogo();
    }
  }

  openInviteModal(): void {
    this.inviteForm = { name: '', email: '', role: 'Colaborador técnico' };
    this.isInviteModalOpen.set(true);
  }

  closeInviteModal(): void {
    this.isInviteModalOpen.set(false);
  }

  sendInvite(): void {
    const success = this.settingsService.inviteMember(
      this.inviteForm.name,
      this.inviteForm.email,
      this.inviteForm.role,
    );
    if (success) {
      this.closeInviteModal();
    }
  }

  manageMember(member: OrganizationMember): void {
    this.selectedMember.set(member);
  }

  closeMemberModal(): void {
    this.selectedMember.set(null);
  }

  removeMember(id: string): void {
    this.settingsService.removeMember(id);
    this.closeMemberModal();
  }

  resendInvites(): void {
    this.settingsService.resendPendingInvitations();
  }

  revokeInvites(): void {
    this.settingsService.revokePendingInvitations();
  }

  // --- Acciones de Roles y Permisos ---
  /**
   * Reasigna el rol a un colaborador del tenant.
   */
  onMemberRoleChange(memberId: string, newRole: string): void {
    this.settingsService.updateMemberRole(memberId, newRole);
  }

  updateSelectedMemberRole(newRole: string): void {
    const current = this.selectedMember();
    if (current) {
      this.selectedMember.set({ ...current, role: newRole });
    }
  }

  getRoleBadgeVariant(role: string): 'primary' | 'info' | 'neutral' {
    if (role === 'Administrador general') return 'primary';
    if (role === 'Coordinador de Proyectos' || role === 'Coordinador de Obra') return 'info';
    return 'neutral';
  }
}
