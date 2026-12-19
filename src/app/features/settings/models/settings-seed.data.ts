import type {
  OrganizationProfile,
  RegionalPreferences,
  NotificationChannelPreference,
  UserProfile,
} from './settings.model';

/** Vacíos hasta que responde el servidor. */
export const INITIAL_USER_PROFILE: UserProfile = {
  id: '',
  firstName: '',
  lastName: '',
  email: '',
  roleTitle: '',
  specialty: '',
  phone: '',
  location: '',
  avatarUrl: '',
  status: 'active',
  roleName: '',
  joinDate: '',
  userIdCode: '',
};

export const INITIAL_REGIONAL_PREFERENCES: RegionalPreferences = {
  locale: 'es-CO',
  timezone: 'America/Bogota',
  dateFormat: 'DD/MM/YYYY',
};

/** Las filas; si están encendidas lo dice el servidor. */
export const INITIAL_NOTIFICATION_CHANNELS: NotificationChannelPreference[] = [
  { id: 'assignments', event: 'Asignaciones: nuevas, cambios y comentarios', email: false, inApp: false },
  { id: 'requests', event: 'Novedades registradas desde el portal', email: false, inApp: false },
  { id: 'evidence', event: 'Asignaciones completadas con sus evidencias', email: false, inApp: false },
  { id: 'reports', event: 'Informes programados listos', email: false, inApp: false },
  { id: 'alerts', event: 'Incumplimientos y vencimientos', email: false, inApp: false },
  { id: 'weekly', event: 'Resumen semanal de actividad y avances', email: false, inApp: false },
];

export const INITIAL_ORGANIZATION_PROFILE: OrganizationProfile = {
  name: '',
  nit: '',
  rut: '',
  email: '',
  phone: '',
  address: '',
  countryCity: '',
  logoUrl: '',
  planName: '',
  activeLicenses: 0,
  totalLicenses: 0,
  members: [],
  pendingInvitations: 0,
};
