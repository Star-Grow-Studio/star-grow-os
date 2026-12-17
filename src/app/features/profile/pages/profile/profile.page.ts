import { CommonModule } from '@angular/common';
import { AccountSecurityComponent } from '@features/settings/components/account-security/account-security.component';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { SessionService } from '@core/auth/services/session.service';
import { TenantService } from '@core/tenant/services/tenant.service';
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
import { toSmallDataUrl } from '@shared/utils/image.util';
import { SettingsService } from '@features/settings/services/settings.service';

export type ProfileTab = 'general' | 'security' | 'preferences' | 'activity';

interface ActivityLogItem {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly time: string;
  readonly icon: 'check-circle' | 'shield' | 'user' | 'bell';
  readonly tone: 'success' | 'info' | 'warning';
}

@Component({
  selector: 'sg-profile-page',
  standalone: true,
  imports: [AccountSecurityComponent, 
    CommonModule,
    FormsModule,
    RouterLink,
    AvatarComponent,
    BadgeComponent,
    ButtonComponent,
    CardComponent,
    IconComponent,
    InputFieldComponent,
    SegmentedComponent,
    SelectComponent,
    SwitchComponent,
  ],
  templateUrl: './profile.page.html',
  styleUrl: './profile.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfilePage {
  readonly activeTab = signal<ProfileTab>('general');

  // Pestañas de navegación
  readonly tabOptions: readonly SegmentedOption[] = [
    { value: 'general', label: 'Datos personales', icon: 'user' },
    { value: 'security', label: 'Seguridad y acceso', icon: 'shield' },
    { value: 'preferences', label: 'Preferencias y alertas', icon: 'bell' },
    { value: 'activity', label: 'Actividad y métricas', icon: 'history' },
  ];

  readonly mobileTabOptions: SelectOption[] = [
    { value: 'general', label: 'Datos personales' },
    { value: 'security', label: 'Seguridad y acceso' },
    { value: 'preferences', label: 'Preferencias y alertas' },
    { value: 'activity', label: 'Actividad y métricas' },
  ];

  // Opciones regionales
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
    { value: 'DD/MM/YYYY', label: 'DD/MM/YYYY (Ej: 16/11/2026)' },
    { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD (Ej: 2026-11-16)' },
    { value: 'MM/DD/YYYY', label: 'MM/DD/YYYY (Ej: 11/16/2026)' },
  ];

  // Formularios locales para edición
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

  preferencesForm = {
    locale: 'es-CO',
    timezone: 'America/Bogota',
    dateFormat: 'DD/MM/YYYY',
  };

  // Historial de auditoría simulado
  readonly activityLog: readonly ActivityLogItem[] = [
    {
      id: 'act-1',
      title: 'Sesión iniciada con éxito',
      description: 'Acceso autenticado desde Chrome en Windows (Bogotá D.C.)',
      time: 'Hoy, 09:15 AM',
      icon: 'shield',
      tone: 'info',
    },
    {
      id: 'act-2',
      title: 'Asignación completada y verificada',
      description: 'Mantenimiento preventivo en Planta Principal con reporte fotográfico',
      time: 'Ayer, 04:30 PM',
      icon: 'check-circle',
      tone: 'success',
    },
    {
      id: 'act-3',
      title: 'Datos de contacto actualizados',
      description: 'Se confirmó el número telefónico y la sede operativa',
      time: 'Hace 3 días',
      icon: 'user',
      tone: 'info',
    },
    {
      id: 'act-4',
      title: 'Notificación de alerta preventiva atendida',
      description: 'Inspección de calibración de sensores en línea 2',
      time: 'Hace 5 días',
      icon: 'bell',
      tone: 'warning',
    },
  ];

  readonly settingsService = inject(SettingsService);
  readonly sessionService = inject(SessionService);
  readonly tenantService = inject(TenantService);

  // Computeds
  readonly user = computed(() => this.sessionService.user());
  readonly tenantName = computed(() => this.tenantService.tenant()?.name ?? '');

  readonly fullName = computed(() => {
    const p = this.settingsService.profile();
    return `${p.firstName} ${p.lastName}`.trim();
  });

  constructor() {
    effect(() => this.resetProfileForm());
    effect(() => this.resetPreferencesForm());
    this.settingsService.loadPreferences().subscribe();
    this.settingsService.loadProfile().subscribe();
  }

  // --- Reset Forms ---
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

  resetPreferencesForm(): void {
    const pr = this.settingsService.preferences();
    this.preferencesForm = {
      locale: pr.locale,
      timezone: pr.timezone,
      dateFormat: pr.dateFormat,
    };
  }

  onSelectTab(tabId: string): void {
    this.activeTab.set(tabId as ProfileTab);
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

  // --- Acciones de Seguridad ---
  updatePassword(): void {
    const { current, newPass, confirm } = this.passwordForm;
    this.settingsService.updatePassword(current, newPass, confirm).subscribe((done) => {
      if (done) this.passwordForm = { current: '', newPass: '', confirm: '' };
    });
  }

  // --- Acciones de Preferencias ---
  savePreferences(): void {
    this.settingsService.updatePreferences({
      locale: this.preferencesForm.locale,
      timezone: this.preferencesForm.timezone,
      dateFormat: this.preferencesForm.dateFormat,
    });
  }

  toggleChannel(channelId: string, type: 'email' | 'inApp'): void {
    this.settingsService.toggleNotificationChannel(channelId, type);
  }
}
