import type {
  OrganizationProfile,
  RegionalPreferences,
  NotificationChannelPreference,
  RoleModulePermission,
  SecuritySettings,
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

/** La verificación en dos pasos y el registro de sesiones aún no existen en el servidor. */
export const INITIAL_SECURITY_SETTINGS: SecuritySettings = {
  twoFactorEnabled: false,
  twoFactorMethod: 'Disponible próximamente',
  activeSessions: [],
};

export const INITIAL_REGIONAL_PREFERENCES: RegionalPreferences = {
  locale: 'es-CO',
  timezone: 'America/Bogota',
  dateFormat: 'DD/MM/YYYY',
};

export const INITIAL_NOTIFICATION_CHANNELS: NotificationChannelPreference[] = [
  {
    id: 'notif-01',
    event: 'Nuevas asignaciones y cambios de estado',
    email: true,
    inApp: true,
  },
  {
    id: 'notif-02',
    event: 'Novedades y solicitudes registradas por reportantes',
    email: true,
    inApp: true,
  },
  {
    id: 'notif-03',
    event: 'Nuevas evidencias fotográficas cargadas en campo',
    email: true,
    inApp: true,
  },
  {
    id: 'notif-04',
    event: 'Emisión, firma y aprobación de informes técnicos',
    email: false,
    inApp: true,
  },
  {
    id: 'notif-05',
    event: 'Alertas críticas de seguridad, riesgos y vencimientos',
    email: true,
    inApp: true,
  },
  {
    id: 'notif-06',
    event: 'Resumen semanal consolidado de actividad y avances',
    email: true,
    inApp: false,
  },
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

export const INITIAL_PERMISSIONS_MATRIX: RoleModulePermission[] = [
  {
    moduleId: 'dashboard',
    moduleName: 'Dashboard & Métricas',
    actionsDescription: 'Visualizar estadísticas generales, estados de proyectos y exportar KPIs',
    adminAccess: 'Acceso total y exportación',
    coordinatorAccess: 'Proyectos asignados',
    collaboratorAccess: 'Vista personal',
    adminGranted: true,
    coordinatorGranted: true,
    collaboratorGranted: true,
  },
  {
    moduleId: 'projects',
    moduleName: 'Proyectos',
    actionsDescription: 'Crear, editar, archivar proyectos y configurar portales públicos',
    adminAccess: 'Acceso total y configuración',
    coordinatorAccess: 'Solo proyectos asignados',
    collaboratorAccess: 'Sin acceso al módulo',
    adminGranted: true,
    coordinatorGranted: true,
    collaboratorGranted: false,
  },
  {
    moduleId: 'assignments',
    moduleName: 'Asignaciones',
    actionsDescription: 'Crear tareas, delegar colaboradores, cambiar estados y fechas límite',
    adminAccess: 'Gestión total',
    coordinatorAccess: 'Crear, asignar y cerrar',
    collaboratorAccess: 'Actualizar propias',
    adminGranted: true,
    coordinatorGranted: true,
    collaboratorGranted: true,
  },
  {
    moduleId: 'evidence',
    moduleName: 'Evidencias fotográficas',
    actionsDescription: 'Capturar fotografías en vivo, validar coordenadas, aprobar y corregir',
    adminAccess: 'Acceso total y aprobación',
    coordinatorAccess: 'Aprobar y solicitar corrección',
    collaboratorAccess: 'Capturar y subir fotos',
    adminGranted: true,
    coordinatorGranted: true,
    collaboratorGranted: true,
  },
  {
    moduleId: 'reports',
    moduleName: 'Informes técnicos',
    actionsDescription: 'Generar informes PDF ejecutivos, firmar digitalmente y descargar',
    adminAccess: 'Generar, firmar y descargar',
    coordinatorAccess: 'Generar y descargar',
    collaboratorAccess: 'Sin acceso al módulo',
    adminGranted: true,
    coordinatorGranted: true,
    collaboratorGranted: false,
  },
  {
    moduleId: 'requests',
    moduleName: 'Solicitudes & Novedades',
    actionsDescription: 'Recibir novedades de reportantes, derivar a asignaciones y dar cierre',
    adminAccess: 'Gestión y derivación total',
    coordinatorAccess: 'Atender y derivar tareas',
    collaboratorAccess: 'Registrar novedades',
    adminGranted: true,
    coordinatorGranted: true,
    collaboratorGranted: true,
  },
  {
    moduleId: 'settings',
    moduleName: 'Configuración general',
    actionsDescription: 'Administrar identidad de empresa, licencias, seguridad y roles',
    adminAccess: 'Control total de configuración',
    coordinatorAccess: 'Sin acceso a configuración',
    collaboratorAccess: 'Sin acceso a configuración',
    adminGranted: true,
    coordinatorGranted: false,
    collaboratorGranted: false,
  },
];
