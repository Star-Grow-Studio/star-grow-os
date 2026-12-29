/**
 * Rutas de la API (relativas a `AppConfig.apiUrl`).
 *
 * Centralizadas para que ningún servicio escriba URLs literales. Las funciones
 * reciben los parámetros necesarios y aplican `encodeURIComponent`.
 */
export const API_ROUTES = {
  auth: {
    login: '/auth/login',
    loginWithCode: '/auth/login/2fa',
    logout: '/auth/logout',
    refresh: '/auth/refresh',
    selectContext: '/auth/select-context',
    contexts: '/auth/contexts',
    passwordChange: '/auth/password/change',
    passwordForgot: '/auth/password/forgot',
    passwordReset: '/auth/password/reset',
    invitationPreview: '/auth/invitations/preview',
    invitationAccept: '/auth/invitations/accept',
    invitationClaim: '/auth/invitations/claim',
  },
  me: {
    profile: '/me',
    access: '/me/access',
  },
  users: {
    /** Miembros activos del tenant: alimenta el directorio de personas (GET). */
    list: '/users',
  },
  tenants: {
    /** Configuración completa (branding, features, settings) del tenant. */
    config: (slug: string): string => `/tenants/${encodeURIComponent(slug)}/config`,
  },
  notifications: {
    /** Feed de notificaciones del usuario activo. */
    list: '/notifications',
    /** Totales de la bandeja (todas, no leídas, leídas y por tono). */
    counter: '/notifications/counter',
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
  groups: {
    /** Grupos de permisos (GET) y alta (POST). */
    list: '/groups',
    one: (id: string): string => `/groups/${encodeURIComponent(id)}`,
    members: (id: string): string => `/groups/${encodeURIComponent(id)}/members`,
  },
  invitations: {
    /** Todas, con su seguimiento. */
    tracking: '/users/invitations/tracking',
    one: (id: string): string => `/users/invitations/${encodeURIComponent(id)}`,
    resend: (id: string): string => `/users/invitations/${encodeURIComponent(id)}/resend`,
    again: (id: string): string => `/users/invitations/${encodeURIComponent(id)}/again`,
  },
  projects: {
    /** Listado (GET, con filtros/orden/paginación) y alta (POST). */
    list: '/projects',
    /** KPIs del portafolio. */
    summary: '/projects/summary',
    /** Valores distintos de cliente y responsable (para filtros). */
    facets: '/projects/facets',
    /** Detalle (GET), edición (PATCH) y archivado (DELETE). */
    detail: (id: string): string => `/projects/${encodeURIComponent(id)}`,
    /** Áreas y subáreas: listado (GET) y alta (POST). */
    members: (id: string): string => `/projects/${encodeURIComponent(id)}/members`,

    /** Equipo, tareas y actividad (GET). */
    work: (id: string): string => `/projects/${encodeURIComponent(id)}/work`,
    workImport: (id: string): string => `/projects/${encodeURIComponent(id)}/work/import`,
    team: (id: string): string => `/projects/${encodeURIComponent(id)}/team`,
    teamInvitations: (id: string): string => `/projects/${encodeURIComponent(id)}/team/invitations`,
    teamInvitation: (id: string, invitationId: string): string =>
      `/projects/${encodeURIComponent(id)}/team/invitations/${encodeURIComponent(invitationId)}`,
    resendInvitation: (invitationId: string): string =>
      `/users/invitations/${encodeURIComponent(invitationId)}/resend`,
    tasks: (id: string): string => `/projects/${encodeURIComponent(id)}/tasks`,
    task: (id: string, taskId: string): string =>
      `/projects/${encodeURIComponent(id)}/tasks/${encodeURIComponent(taskId)}`,
    /** Cargos del proyecto. */
    roles: (id: string): string => `/projects/${encodeURIComponent(id)}/roles`,
    role: (id: string, roleId: string): string =>
      `/projects/${encodeURIComponent(id)}/roles/${encodeURIComponent(roleId)}`,

    areas: (id: string): string => `/projects/${encodeURIComponent(id)}/areas`,
    /** Un área: edición (PATCH) y borrado (DELETE). */
    area: (id: string, areaId: string): string =>
      `/projects/${encodeURIComponent(id)}/areas/${encodeURIComponent(areaId)}`,
    /** Imagen que identifica un área: poner o cambiar (PUT multipart) y quitar (DELETE). */
    areaImage: (id: string, areaId: string): string =>
      `/projects/${encodeURIComponent(id)}/areas/${encodeURIComponent(areaId)}/image`,
    /** Fotos del proyecto: listado (GET) y subida multipart (POST). */
    photos: (id: string): string => `/projects/${encodeURIComponent(id)}/photos`,
    /** Una foto: edición (PATCH) y borrado (DELETE). */
    photo: (id: string, photoId: string): string =>
      `/projects/${encodeURIComponent(id)}/photos/${encodeURIComponent(photoId)}`,
  },
  platform: {
    /** Listado y alta de empresas (área de plataforma). */
    tenants: '/platform/tenants',
    tenant: (slug: string): string => `/platform/tenants/${encodeURIComponent(slug)}`,
    tenantSuspend: (slug: string): string => `/platform/tenants/${encodeURIComponent(slug)}/suspend`,
    tenantReactivate: (slug: string): string => `/platform/tenants/${encodeURIComponent(slug)}/reactivate`,
    tenantCancel: (slug: string): string => `/platform/tenants/${encodeURIComponent(slug)}/cancel`,
    /** Comentarios rápidos de cierre que el superadmin configura por empresa. */
    tenantQuickComments: (slug: string): string =>
      `/platform/tenants/${encodeURIComponent(slug)}/quick-comments`,
    /**
     * Comprobación de disponibilidad de subdominio.
     * Nota para el backend: debe registrarse antes que `/platform/tenants/:slug`.
     */
    tenantAvailability: '/platform/tenants/availability',
    /** Gestión de planes comerciales y catálogo de módulos asignables. */
    plans: '/platform/plans',
    plan: (id: string): string => `/platform/plans/${encodeURIComponent(id)}`,
    planModules: (id: string): string => `/platform/plans/${encodeURIComponent(id)}/modules`,
    planActivate: (id: string): string => `/platform/plans/${encodeURIComponent(id)}/activate`,
    planDeactivate: (id: string): string => `/platform/plans/${encodeURIComponent(id)}/deactivate`,
    modules: '/platform/modules',
    modulesCatalog: '/platform/modules/catalog',
    modulePlans: (code: string): string => `/platform/modules/${encodeURIComponent(code)}/plans`,
  },
} as const;
