import type { IconName } from '@shared/components/icon/icon-registry';

export type SettingsTab = 'perfil' | 'seguridad' | 'preferencias' | 'organizacion' | 'operacion' | 'roles';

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
    id: 'operacion',
    label: 'Operación',
    icon: 'clipboard',
    description: 'Reglas de fotos, ubicación y novedades',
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
  roleCode: string;
  status: 'active' | 'inactive';
  /** Falso si no tengo permisos suficientes para cambiarlo (o soy yo). */
  manageable: boolean;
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

/** Reglas de operación que ajusta cada empresa. */
export interface OperationRules {
  minEvidences: number;
  maxEvidences: number;
  maxGpsErrorM: number;
  requireLocationToStart: boolean;
  requireLocationToComplete: boolean;
  autoResolveRequest: boolean;
}
