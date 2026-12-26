/** Modo de tema solicitado (puede delegar en la preferencia del sistema). */
export type ThemeMode = 'light' | 'dark' | 'system';

/** Modo de tema efectivamente aplicado al documento. */
export type ResolvedThemeMode = 'light' | 'dark';

/**
 * Contrato entre ThemeService y los estilos (src/styles/_theme.scss).
 *
 * ThemeService sólo sobrescribe estas variables en `document.documentElement`;
 * el resto de derivados (tonos suaves, superficies, sombras) se calculan en CSS
 * con `color-mix()` a partir de ellas.
 */
export const THEME_CSS_VARIABLES = {
  primary: '--color-primary',
  secondary: '--color-secondary',
  accent: '--color-accent',
  success: '--color-success',
  warning: '--color-warning',
  danger: '--color-danger',
  onPrimary: '--color-on-primary',
  onSuccess: '--color-on-success',
  onDanger: '--color-on-danger',
  radiusBase: '--radius-base',
} as const;

export type ThemeCssVariable = (typeof THEME_CSS_VARIABLES)[keyof typeof THEME_CSS_VARIABLES];

/** Atributo del documento que activa el tema resuelto. */
export const THEME_MODE_ATTRIBUTE = 'data-theme';

/** Selector del `<meta>` usado por navegadores/PWA para colorear la interfaz. */
export const THEME_COLOR_META_SELECTOR = 'meta[name="theme-color"]';

/** Selector del favicon declarado en `index.html`. */
export const FAVICON_SELECTOR = 'link[rel="icon"]';
