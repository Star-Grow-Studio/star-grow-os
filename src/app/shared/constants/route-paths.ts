/**
 * Segmentos de ruta de la aplicación.
 *
 * Se usan tanto en las tablas de routing como en redirecciones y navegación,
 * de modo que no existan rutas escritas a mano en distintos puntos.
 */
export const ROUTE_PATHS = {
  root: '',
  auth: 'auth',
  login: 'login',
  selectContext: 'select-context',
  changePassword: 'change-password',
  forgotPassword: 'forgot-password',
  acceptInvitation: 'accept-invitation',
  platform: 'platform',
  tenants: 'tenants',
  plans: 'plans',
  features: 'features',
  app: 'app',
  dashboard: 'dashboard',
  projects: 'projects',
  assignments: 'assignments',
  recurrentTasks: 'recurrent',
  employees: 'employees',
  invitations: 'invitations',
  groups: 'groups',
  evidence: 'evidence',
  reports: 'reports',
  feedback: 'feedback',
  requests: 'novedades',
  publicRequests: 'solicitudes',
  notifications: 'notifications',
  settings: 'settings',
  forbidden: 'no-autorizado',
  tenantUnavailable: 'tenant-no-disponible',
  notFound: '**',
} as const;

/** Parámetros de query usados por la aplicación. */
export const QUERY_PARAMS = {
  /** URL a la que volver tras iniciar sesión. */
  redirect: 'redirect',
} as const;

/** URLs absolutas construidas a partir de los segmentos anteriores. */
export const APP_URLS = {
  auth: {
    login: `/${ROUTE_PATHS.auth}/${ROUTE_PATHS.login}`,
    selectContext: `/${ROUTE_PATHS.auth}/${ROUTE_PATHS.selectContext}`,
    changePassword: `/${ROUTE_PATHS.auth}/${ROUTE_PATHS.changePassword}`,
    forgotPassword: `/${ROUTE_PATHS.auth}/${ROUTE_PATHS.forgotPassword}`,
  },
  acceptInvitation: `/${ROUTE_PATHS.acceptInvitation}`,
  platform: {
    root: `/${ROUTE_PATHS.platform}`,
    tenants: `/${ROUTE_PATHS.platform}/${ROUTE_PATHS.tenants}`,
    plans: `/${ROUTE_PATHS.platform}/${ROUTE_PATHS.plans}`,
    features: `/${ROUTE_PATHS.platform}/${ROUTE_PATHS.features}`,
  },
  app: {
    root: `/${ROUTE_PATHS.app}`,
    dashboard: `/${ROUTE_PATHS.app}/${ROUTE_PATHS.dashboard}`,
    projects: `/${ROUTE_PATHS.app}/${ROUTE_PATHS.projects}`,
    assignments: `/${ROUTE_PATHS.app}/${ROUTE_PATHS.assignments}`,
    recurrentTasks: `/${ROUTE_PATHS.app}/${ROUTE_PATHS.assignments}/${ROUTE_PATHS.recurrentTasks}`,
    employees: `/${ROUTE_PATHS.app}/${ROUTE_PATHS.employees}`,
    invitations: `/${ROUTE_PATHS.app}/${ROUTE_PATHS.employees}/${ROUTE_PATHS.invitations}`,
    groups: `/${ROUTE_PATHS.app}/${ROUTE_PATHS.employees}/${ROUTE_PATHS.groups}`,
    evidence: `/${ROUTE_PATHS.app}/${ROUTE_PATHS.evidence}`,
    reports: `/${ROUTE_PATHS.app}/${ROUTE_PATHS.reports}`,
    feedback: `/${ROUTE_PATHS.app}/${ROUTE_PATHS.feedback}`,
    requests: `/${ROUTE_PATHS.app}/${ROUTE_PATHS.requests}`,
    notifications: `/${ROUTE_PATHS.app}/${ROUTE_PATHS.notifications}`,
    settings: `/${ROUTE_PATHS.app}/${ROUTE_PATHS.settings}`,
  },
  publicRequests: {
    portal: (slug: string): string => `/${ROUTE_PATHS.publicRequests}/${encodeURIComponent(slug)}`,
    tracking: (token: string): string => `/${ROUTE_PATHS.publicRequests}/seguimiento/${encodeURIComponent(token)}`,
  },
  forbidden: `/${ROUTE_PATHS.forbidden}`,
  tenantUnavailable: `/${ROUTE_PATHS.tenantUnavailable}`,
} as const;
