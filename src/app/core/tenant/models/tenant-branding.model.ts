import type { ThemeMode } from '@core/theme/models/theme.model';

/** Colores de marca configurables por tenant. */
export interface BrandColors {
  readonly primary: string;
  readonly secondary: string;
  readonly accent: string;
  readonly success: string;
  readonly warning: string;
  readonly danger: string;
}

/**
 * Branding del tenant.
 *
 * Es la única entrada de ThemeService: la interfaz nunca decide colores por
 * nombre de empresa ni por `if (tenant === ...)`.
 */
export interface TenantBranding {
  readonly logoUrl?: string;
  readonly faviconUrl?: string;
  readonly colors: BrandColors;
  /** Radio base del design system (cualquier unidad CSS). */
  readonly borderRadius?: string;
  /**
   * Modo de tema propuesto por el tenant; `system` delega en el sistema
   * operativo. Es un valor por defecto: la elección del usuario prevalece y se
   * conserva entre sesiones (ver `ThemeService`).
   */
  readonly themeMode?: ThemeMode;
}
