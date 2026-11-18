import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { SessionService } from '@core/auth/services/session.service';
import { NotificationService } from '@core/notifications/services/notification.service';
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
import {
  SettingsService,
} from '@features/settings/services/settings.service';
import type {
  DeviceSession,
  NotificationChannelPreference,
  RegionalPreferences,
  UserProfile,
} from '@features/settings/models/settings.model';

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
  imports: [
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
  readonly settingsService: SettingsService;
  readonly sessionService: SessionService;
  readonly notificationService: NotificationService;
  readonly tenantService?: TenantService;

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
    { value: 'en-US', label: 'English (United States)' },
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

  // Computeds
  readonly user = computed(() => this.sessionService.user());
  readonly tenantName = computed(() => this.tenantService?.tenant()?.name ?? 'Star Grow Studio');

  readonly fullName = computed(() => {
    const p = this.settingsService.profile();
    return `${p.firstName} ${p.lastName}`.trim();
  });

  constructor(
    settingsService?: SettingsService,
    sessionService?: SessionService,
    notificationService?: NotificationService,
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

    if (sessionService) {
      this.sessionService = sessionService;
    } else {
      try {
        this.sessionService = inject(SessionService);
      } catch {
        this.sessionService = {} as SessionService;
      }
    }

    if (notificationService) {
      this.notificationService = notificationService;
    } else {
      try {
        this.notificationService = inject(NotificationService);
      } catch {
        this.notificationService = { push: () => '' } as unknown as NotificationService;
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
    this.resetPreferencesForm();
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
    const ok = this.settingsService.updateProfile({
      firstName: this.profileForm.firstName,
      lastName: this.profileForm.lastName,
      roleTitle: this.profileForm.roleTitle,
      specialty: this.profileForm.specialty,
      phone: this.profileForm.phone,
      location: this.profileForm.location,
    });

    if (ok) {
      const currentUser = this.sessionService.user();
      if (currentUser && this.sessionService.patchUser) {
        this.sessionService.patchUser({
          ...currentUser,
          firstName: this.profileForm.firstName,
          lastName: this.profileForm.lastName,
        });
      }
    }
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
          const currentUser = this.sessionService.user();
          if (currentUser && this.sessionService.patchUser) {
            this.sessionService.patchUser({
              ...currentUser,
              avatarUrl: result,
            });
          }
        }
      };
      reader.readAsDataURL(input.files[0]);
    }
  }

  removeAvatar(): void {
    this.settingsService.removeAvatar();
    const currentUser = this.sessionService.user();
    if (currentUser && this.sessionService.patchUser) {
      this.sessionService.patchUser({
        ...currentUser,
        avatarUrl: undefined,
      });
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
      this.passwordForm = { current: '', newPass: '', confirm: '' };
    }
  }

  toggle2FA(): void {
    this.settingsService.toggle2FA();
  }

  closeOtherSessions(): void {
    this.settingsService.terminateOtherSessions();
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
