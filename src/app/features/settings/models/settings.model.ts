import type { IconName } from '@shared/components/icon/icon-registry';

export type SettingsTab =
  | 'perfil'
  | 'seguridad'
  | 'preferencias'
  | 'organizacion'
  | 'apariencia'
  | 'operacion'
  | 'informes'
  | 'roles';

/** Apariencia de la empresa: color principal (`null` = el de la plataforma) y tema por defecto. */
export interface Appearance {
  readonly primaryColor: string | null;
  readonly themeMode: 'light' | 'dark' | 'system';
}

export interface SettingsTabItem {
  readonly id: SettingsTab;
  readonly label: string;
  readonly icon: IconName;
  readonly description: string;
}

export type ReportTypeKey = 'weekly_progress' | 'monthly_executive' | 'quality_audit' | 'evidence_summary';

export interface ReportSchedule {
  readonly frequency: 'off' | 'weekly' | 'biweekly' | 'monthly';
  /** Semanal: 1 (lunes) a 7. Mensual: día del mes. */
  readonly day: number;
  readonly format: 'PDF' | 'EXCEL';
  readonly perProject: boolean;
}

/** Opciones de los informes de la empresa. */
export interface ReportOptions {
  readonly header: string;
  readonly footer: string;
  readonly showLogo: boolean;
  readonly signatures: readonly string[];
  readonly photosPerAssignment: number;
  readonly onlyApprovedEvidence: boolean;
  readonly sections: Readonly<Record<ReportTypeKey, readonly string[]>>;
  readonly schedules: Readonly<Record<ReportTypeKey, ReportSchedule>>;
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
    id: 'apariencia',
    label: 'Apariencia',
    icon: 'palette',
    description: 'Color principal y tema de la aplicación para toda la empresa',
  },
  {
    id: 'operacion',
    label: 'Operación',
    icon: 'clipboard',
    description: 'Reglas de fotos, ubicación y novedades',
  },
  {
    id: 'informes',
    label: 'Informes',
    icon: 'chart',
    description: 'Encabezado, firmas y contenido de los informes',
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

/** Respuesta de `GET /me/preferences`. */
export interface UserPreferences {
  locale: string;
  timezone: string;
  dateFormat: string;
  notifications: Record<string, { email: boolean; push: boolean }>;
}

export interface RoleGrant {
  readonly code: string;
  readonly name: string;
  readonly editable: boolean;
  /** La empresa cambió los permisos de fábrica. */
  readonly custom: boolean;
  readonly permissions: readonly string[];
}

export interface PermissionModule {
  readonly code: string;
  readonly name: string;
  readonly description: string;
  readonly permissions: readonly { readonly code: string; readonly name: string }[];
}

export interface PermissionMatrixData {
  readonly modules: readonly PermissionModule[];
  readonly roles: readonly RoleGrant[];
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

/** Reglas de operación que ajusta cada empresa. */
export interface OperationRules {
  minEvidences: number;
  maxEvidences: number;
  maxGpsErrorM: number;
  requireLocationToStart: boolean;
  requireLocationToComplete: boolean;
  autoResolveRequest: boolean;
  autoApproveEvidence: boolean;
}
