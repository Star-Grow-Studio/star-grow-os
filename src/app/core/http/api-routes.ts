/**
 * Rutas de la API (relativas a `AppConfig.apiUrl`).
 *
 * Centralizadas para que ningún servicio escriba URLs literales. Las funciones
 * reciben los parámetros necesarios y aplican `encodeURIComponent`.
 */
export const API_ROUTES = {
  auth: {
    login: '/auth/login',
    logout: '/auth/logout',
    refresh: '/auth/refresh',
    me: '/auth/me',
  },
  tenants: {
    /** Configuración completa (branding, features, settings) del tenant. */
    config: (slug: string): string => `/tenants/${encodeURIComponent(slug)}/config`,
  },
  notifications: {
    /** Feed de notificaciones del usuario activo. */
    list: '/notifications',
    read: (id: string): string => `/notifications/${encodeURIComponent(id)}/read`,
    readAll: '/notifications/read-all',
  },
  dashboard: {
    /** Contenido completo del panel del tenant activo. */
    overview: '/dashboard',
  },
  requests: {
    /** Gestión interna de novedades / solicitudes */
    list: '/requests',
    detail: (id: string): string => `/requests/${encodeURIComponent(id)}`,
    assign: (id: string): string => `/requests/${encodeURIComponent(id)}/assign`,
    status: (id: string): string => `/requests/${encodeURIComponent(id)}/status`,
    activity: (id: string): string => `/requests/${encodeURIComponent(id)}/activity`,
    convertToAssignment: (id: string): string => `/requests/${encodeURIComponent(id)}/convert-assignment`,
    portalConfig: (projectId: string): string => `/projects/${encodeURIComponent(projectId)}/requests-portal-config`,
    /** Endpoints públicos para el portal de solicitudes y novedades */
    publicPortal: (slug: string): string => `/public/requests-portal/${encodeURIComponent(slug)}`,
    publicSubmit: (slug: string): string => `/public/requests-portal/${encodeURIComponent(slug)}/submit`,
    publicTracking: (token: string): string => `/public/requests-tracking/${encodeURIComponent(token)}`,
  },
  platform: {
    /** Listado y alta de empresas (área de plataforma). */
    tenants: '/platform/tenants',
    tenant: (slug: string): string => `/platform/tenants/${encodeURIComponent(slug)}`,
    /**
     * Comprobación de disponibilidad de subdominio.
     * Nota para el backend: debe registrarse antes que `/platform/tenants/:slug`.
     */
    tenantAvailability: '/platform/tenants/availability',
  },
} as const;
