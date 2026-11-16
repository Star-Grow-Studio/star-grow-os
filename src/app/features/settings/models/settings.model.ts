import type { IconName } from '@shared/components/icon/icon-registry';

export type SettingsTab = 'perfil' | 'seguridad' | 'preferencias' | 'organizacion' | 'roles';

export interface SettingsTabItem {
  readonly id: SettingsTab;
  readonly label: string;
  readonly icon: IconName;
  readonly description: string;
}

export const SETTINGS_TABS: readonly SettingsTabItem[] = [
  {
    id: 'perfil',
    label: 'Perfil',
    icon: 'user',
    description: 'Datos personales, credenciales públicas y contacto del usuario',
  },
  {
    id: 'seguridad',
    label: 'Seguridad',
    icon: 'shield',
    description: 'Contraseñas, autenticación en dos pasos y dispositivos activos',
  },
  {
    id: 'preferencias',
    label: 'Preferencias y notificaciones',
    icon: 'bell',
    description: 'Idioma, huso horario, formatos regionales y canales de alerta',
  },
  {
    id: 'organizacion',
    label: 'Organización',
    icon: 'building',
    description: 'Identidad corporativa, datos fiscales y licencias de equipo',
  },
  {
    id: 'roles',
    label: 'Roles y permisos',
    icon: 'users',
    description: 'Niveles de acceso y matriz de permisos por módulo del sistema',
  },
] as const;

export interface UserProfile {
  readonly id: string;
  firstName: string;
  lastName: string;
  email: string;
  roleTitle: string;
  specialty: string;
  phone: string;
  location: string;
  avatarUrl?: string;
  status: 'active' | 'inactive';
  roleName: string;
  joinDate: string;
  lastAccess: string;
  userIdCode: string;
}

export interface SecuritySettings {
  twoFactorEnabled: boolean;
  twoFactorMethod: string;
  activeSessions: DeviceSession[];
}

export interface DeviceSession {
  readonly id: string;
  deviceName: string;
  browser: string;
  location: string;
  ip: string;
  lastActive: string;
  isCurrent: boolean;
  icon: 'device-desktop' | 'phone';
}

export interface RegionalPreferences {
  locale: string;
  timezone: string;
  dateFormat: string;
}

export interface NotificationChannelPreference {
  readonly id: string;
  event: string;
  email: boolean;
  inApp: boolean;
}

export interface OrganizationMember {
  readonly id: string;
  name: string;
  email: string;
  role: string;
  initials: string;
  avatarUrl?: string;
}

export interface OrganizationProfile {
  name: string;
  nit: string;
  rut: string;
  email: string;
  phone: string;
  address: string;
  countryCity: string;
  logoUrl?: string;
  planName: string;
  activeLicenses: number;
  totalLicenses: number;
  members: OrganizationMember[];
  pendingInvitations: number;
}

export interface RoleCardItem {
  readonly id: string;
  name: string;
  badgeVariant: 'primary' | 'info' | 'neutral' | 'success';
  description: string;
  memberCount: number;
}

export interface RoleModulePermission {
  readonly moduleId: string;
  moduleName: string;
  actionsDescription: string;
  adminAccess: string;
  coordinatorAccess: string;
  collaboratorAccess: string;
  adminGranted: boolean;
  coordinatorGranted: boolean;
  collaboratorGranted: boolean;
}

/** Logotipo corporativo oficial predeterminado (Opera Constructora) */
export const DEFAULT_ORGANIZATION_LOGO =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48"><defs><linearGradient id="opera-bg" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="%231D4ED8"/><stop offset="100%" stop-color="%232563EB"/></linearGradient><linearGradient id="opera-glow" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="%2360A5FA"/><stop offset="100%" stop-color="%2338BDF8"/></linearGradient></defs><rect width="48" height="48" rx="10" fill="url(%23opera-bg)"/><path d="M24 10 L38 18 L38 32 L24 40 L10 32 L10 18 Z" fill="none" stroke="%23FFFFFF" stroke-width="2.5" stroke-linejoin="round"/><path d="M24 10 L24 25 M24 25 L38 18 M24 25 L10 18 M24 25 L24 40" stroke="%23FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="24" cy="25" r="3.5" fill="url(%23opera-glow)"/></svg>';
