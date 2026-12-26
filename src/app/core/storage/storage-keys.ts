/**
 * Claves de almacenamiento de la aplicación.
 * Centralizadas para evitar "magic strings" y colisiones entre módulos.
 */
export const STORAGE_KEYS = {
  /** Sesión autenticada (usuario + tokens). */
  session: 'auth.session',
  /** Preferencia de tema elegida por el usuario (light | dark | system). */
  themeMode: 'theme.mode',
  /** Última marca aplicada (colores, radio y tema). También la lee `index.html` al arrancar. */
  themeBrand: 'theme.brand',
  /** Sidebar reducido a iconos (preferencia de interfaz del usuario). */
  sidebarCollapsed: 'layout.sidebarCollapsed',
  /** Portafolio de proyectos (creados/editados en modo simulado). */
  projects: 'projects.items',
  /**
   * Datos de un proyecto que la API aún no gestiona (tareas, fotos, equipo, actividad).
   * Se guardan localmente por id mientras esos módulos se migran al backend.
   */
  projectExtras: 'projects.extras',
  /** Solicitudes / Novedades de usuarios y reportantes (project_requests). */
  requests: 'requests.items',
  /** Configuraciones del portal público por proyecto. */
  portalConfigs: 'requests.portal_configs',
} as const;

export type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];
