import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { finalize, forkJoin, shareReplay, type Observable } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { PushNotificationsService } from '@features/assignments/services/push-notifications.service';
import { AccountSecurityComponent } from '../../components/account-security/account-security.component';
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
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';
import { OperationRulesComponent } from '../../components/operation-rules/operation-rules.component';
import { ReportOptionsComponent } from '../../components/report-options/report-options.component';
import {
  AppearanceSettingsComponent,
  PLATFORM_PRIMARY,
} from '../../components/appearance-settings/appearance-settings.component';
import { PermissionsMatrixComponent } from '../../components/permissions-matrix/permissions-matrix.component';
import { toSmallDataUrl } from '@shared/utils/image.util';

import { SettingsService } from '../../services/settings.service';
import {
  SETTINGS_TABS,
  type Appearance,
  type OperationRules,
  type OrganizationMember,
  type ReportOptions,
  type SettingsTab,
  type SettingsTabItem,
} from '../../models/settings.model';
import { trackChanges } from '@shared/utils/unsaved-changes';

@Component({
  selector: 'sg-settings-page',
  standalone: true,
  imports: [SkeletonComponent, AccountSecurityComponent, 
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
    OperationRulesComponent,
    ReportOptionsComponent,
    AppearanceSettingsComponent,
    PermissionsMatrixComponent,
  ],
  templateUrl: './settings.page.html',
  styleUrl: './settings.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsPage {
  readonly settingsService = inject(SettingsService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  /** Cada quien ve solo las pestañas que su rol le permite usar. */
  readonly tabs = computed<readonly SettingsTabItem[]>(() =>
    SETTINGS_TABS.filter((tab) =>
      tab.id === 'organizacion' || tab.id === 'apariencia' || tab.id === 'operacion' || tab.id === 'informes'
        ? this.settingsService.canReadSettings()
        : tab.id !== 'roles' || this.settingsService.canReadUsers(),
    ),
  );
  protected readonly push = inject(PushNotificationsService);
  readonly tabOptions = computed<readonly SegmentedOption[]>(() =>
    this.tabs().map((t) => ({ value: t.id, label: t.label, icon: t.icon })),
  );
  readonly mobileTabOptions = computed<SelectOption[]>(() =>
    this.tabs().map((t) => ({ value: t.id, label: t.label })),
  );

  // Regional options
  readonly languageOptions: SelectOption[] = [
    { value: 'es-CO', label: 'Español (Colombia)' },
    { value: 'es-MX', label: 'Español (México)' },
    { value: 'es-ES', label: 'Español (España)' },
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
    email: '',
    role: 'employee',
  };

  private readonly inviteChanges = trackChanges(() => this.inviteForm, () => this.isInviteModalOpen());
  private readonly profileChanges = trackChanges(() => this.profileForm);
  private readonly orgChanges = trackChanges(() => this.orgForm);
  private readonly passwordChanges = trackChanges(() => this.passwordForm);

  // Member management modal state
  readonly selectedMember = signal<OrganizationMember | null>(null);

  /** Pestañas cuyos datos aún no llegan: muestran su esqueleto en vez de un formulario vacío. */
  private readonly pendingTabs = signal<ReadonlySet<SettingsTab>>(new Set());
  protected readonly tabLoading = computed(() => this.pendingTabs().has(this.settingsService.activeTab()));
  protected readonly visibleTab = computed(() => (this.tabLoading() ? null : this.settingsService.activeTab()));

  constructor() {
    // La pestaña viaja en la URL (`?tab=profile`): se puede enlazar y sobrevive a recargas.
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const tab = tabFromParam(params.get('tab'));
      if (tab) this.settingsService.setActiveTab(tab);
    });
    this.passwordChanges.start();
    // Los formularios siguen a lo que responde el servidor.
    effect(() => this.resetProfileForm());
    effect(() => this.resetOrgForm());
    effect(() => this.resetPreferencesForm());
    const { settingsService: settings } = this;
    const members = settings.loadMembers().pipe(shareReplay(1));
    this.track('perfil', settings.loadProfile());
    this.track('preferencias', settings.loadPreferences());
    this.track('organizacion', settings.loadOrganization(), members);
    this.track('roles', settings.loadPermissions(), members);
    this.track('operacion', settings.loadRules());
    this.track('informes', settings.loadReportOptions());
    this.track('apariencia', settings.loadAppearance());
  }

  private track(tab: SettingsTab, ...loads: readonly Observable<boolean>[]): void {
    this.pendingTabs.update((tabs) => new Set(tabs).add(tab));
    forkJoin(loads)
      .pipe(
        finalize(() => this.pendingTabs.update((tabs) => new Set([...tabs].filter((t) => t !== tab)))),
      )
      .subscribe();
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
    this.profileChanges.start();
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
    this.orgChanges.start();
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
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab: tabToParam(tabId as SettingsTab) },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  // --- Acciones de Perfil ---
  saveProfile(): void {
    this.settingsService
      .updateProfile({
        firstName: this.profileForm.firstName,
        lastName: this.profileForm.lastName,
        roleTitle: this.profileForm.roleTitle,
        specialty: this.profileForm.specialty,
        phone: this.profileForm.phone,
        location: this.profileForm.location,
      })
      .subscribe();
  }

  cancelProfile(): void {
    this.resetProfileForm();
  }

  async onAvatarChange(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    // Sin esto, volver a elegir el mismo archivo no dispara el cambio.
    input.value = '';
    if (file) this.settingsService.updateAvatar(await toSmallDataUrl(file)).subscribe();
  }

  removeAvatar(): void {
    this.settingsService.removeAvatar().subscribe();
  }

  copyUserId(code: string): void {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(code);
    }
  }

  // --- Acciones de Seguridad ---
  updatePassword(): void {
    const { current, newPass, confirm } = this.passwordForm;
    this.settingsService.updatePassword(current, newPass, confirm).subscribe((done) => {
      if (done) this.passwordForm = { current: '', newPass: '', confirm: '' };
    });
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
    this.settingsService.updateOrganization({ ...this.orgForm }).subscribe();
  }

  cancelOrganization(): void {
    this.resetOrgForm();
  }

  removeLogo(): void {
    this.settingsService.removeLogo().subscribe();
  }

  async onLogoChange(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    // En PNG para que también salga en los informes; si pesa demasiado, se reduce.
    let logoUrl = await toSmallDataUrl(file, 256, 'image/png');
    if (logoUrl.length > 90_000) logoUrl = await toSmallDataUrl(file, 144, 'image/png');
    this.settingsService.updateOrganization({ logoUrl }).subscribe();
  }

  // --- Reglas de operación ---
  saveRules(rules: OperationRules): void {
    this.settingsService.updateRules(rules).subscribe();
  }

  saveAppearance(appearance: Appearance): void {
    this.settingsService.updateAppearance(appearance, PLATFORM_PRIMARY).subscribe();
  }

  saveReportOptions(options: ReportOptions): void {
    this.settingsService.updateReportOptions(options).subscribe();
  }

  saveRolePermissions({ role, permissions }: { role: string; permissions: readonly string[] | null }): void {
    this.settingsService.saveRolePermissions(role, permissions).subscribe();
  }

  enablePush(): void {
    void this.push.enable();
  }

  // --- Miembros ---
  openInviteModal(): void {
    this.inviteForm = { email: '', role: 'employee' };
    this.inviteChanges.start();
    this.isInviteModalOpen.set(true);
  }

  closeInviteModal(): void {
    this.inviteChanges.leave(() => this.isInviteModalOpen.set(false));
  }

  sendInvite(): void {
    this.settingsService.inviteMember(this.inviteForm.email, this.inviteForm.role).subscribe((sent) => {
      if (sent) this.isInviteModalOpen.set(false);
    });
  }

  manageMember(member: OrganizationMember): void {
    this.selectedMember.set(member);
  }

  closeMemberModal(): void {
    this.selectedMember.set(null);
  }

  removeMember(id: string): void {
    this.settingsService.deactivateMember(id).subscribe((done) => {
      if (done) this.closeMemberModal();
    });
  }

  resendInvites(): void {
    this.settingsService.resendPendingInvitations().subscribe();
  }

  revokeInvites(): void {
    this.settingsService.revokePendingInvitations().subscribe();
  }

  onMemberRoleChange(memberId: string, roleCode: string): void {
    const member = this.settingsService.organization().members.find((m) => m.id === memberId);
    if (!member || member.roleCode === roleCode) return;
    this.settingsService.updateMemberRole(memberId, roleCode).subscribe((done) => {
      const open = this.selectedMember();
      if (done && open?.id === memberId) this.selectedMember.set({ ...open, roleCode });
    });
  }

  getRoleBadgeVariant(roleCode: string): 'primary' | 'info' | 'neutral' {
    if (roleCode === 'tenant_admin') return 'primary';
    return roleCode === 'team_lead' ? 'info' : 'neutral';
  }
}

/** Nombre de la pestaña en la URL: `profile` para el perfil, el id para el resto. */
const PROFILE_PARAM = 'profile';

function tabToParam(tab: SettingsTab): string {
  return tab === 'perfil' ? PROFILE_PARAM : tab;
}

/** Pestaña pedida por `?tab=`; `null` si no corresponde a ninguna. */
function tabFromParam(param: string | null): SettingsTab | null {
  if (!param) return null;
  const id = param === PROFILE_PARAM ? 'perfil' : param;
  return SETTINGS_TABS.some((tab) => tab.id === id) ? (id as SettingsTab) : null;
}
