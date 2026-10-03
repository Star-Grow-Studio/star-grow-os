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
