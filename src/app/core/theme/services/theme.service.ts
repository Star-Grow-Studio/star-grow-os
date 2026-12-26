import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';

import { LoggerService } from '@core/error-handler/services/logger.service';
import { StorageService } from '@core/storage/services/storage.service';
import { STORAGE_KEYS } from '@core/storage/storage-keys';
import {
  FAVICON_SELECTOR,
  THEME_COLOR_META_SELECTOR,
  THEME_CSS_VARIABLES,
  THEME_MODE_ATTRIBUTE,
  type ResolvedThemeMode,
  type ThemeCssVariable,
  type ThemeMode,
} from '@core/theme/models/theme.model';
import type { TenantBranding } from '@core/tenant/models/tenant-branding.model';
import { parseHexColor, readableForeground } from '@shared/utils/color.util';

/** Parte de la marca que se recuerda en el navegador (sin imágenes, que pueden pesar mucho). */
type StoredBrand = Pick<TenantBranding, 'colors' | 'borderRadius' | 'themeMode'>;

/** Logo centrado en un cuadrado: la pestaña deforma los apaisados. También lo hace `index.html`. */
function faviconFrom(logoUrl: string | undefined): string | undefined {
  // Un SVG usado como icono solo puede contener imágenes incrustadas.
  if (!logoUrl || !/^data:image\/[\w.+-]+;base64,[\w+/=]+$/.test(logoUrl)) return logoUrl;
  return `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><image width="64" height="64" href="${logoUrl}"/></svg>`,
  )}`;
}

/** Modo de tema con el que arranca la aplicación sin preferencia previa. */
const DEFAULT_THEME_MODE: ThemeMode = 'system';

/**
 * Aplica el tema del tenant activo como variables CSS.
 *
 * Flujo: TenantService → TenantBranding → ThemeService → CSS variables → UI.
 * Nunca conoce tenants concretos: sólo traduce un branding a tokens.
 *
 * El modo de tema convive con la preferencia del usuario: el branding propone
 * un modo por defecto (`system` delega en el sistema operativo) y, en cuanto la
 * persona elige el suyo, su elección manda y se conserva entre sesiones.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly storage = inject(StorageService);
  private readonly logger = inject(LoggerService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly appliedBranding = signal<TenantBranding | null>(null);
  /** Preferencia elegida explícitamente por el usuario (`null` si no la hay). */
  private readonly preference = signal<ThemeMode | null>(this.readStoredMode());
  private readonly mode = signal<ThemeMode>(this.preference() ?? DEFAULT_THEME_MODE);
  private readonly resolvedModeState = signal<ResolvedThemeMode>('light');

  // `index.html` puede haber puesto ya el logo de la empresa en `href`.
  private readonly defaultFaviconHref =
    this.readAttribute(FAVICON_SELECTOR, 'data-default') ?? this.readAttribute(FAVICON_SELECTOR, 'href');
  private readonly defaultThemeColor = this.readAttribute(THEME_COLOR_META_SELECTOR, 'content');

  /** Branding actualmente aplicado (`null` cuando se usan los valores por defecto). */
  readonly branding = this.appliedBranding.asReadonly();

  /** Modo de tema seleccionado (incluye `system`). */
  readonly themeMode = this.mode.asReadonly();

  /** Modo de tema efectivo tras resolver la preferencia del sistema. */
  readonly resolvedMode = this.resolvedModeState.asReadonly();

  /** `true` cuando la persona eligió su propio modo (y no sigue el de la empresa). */
  readonly hasPreference = computed(() => this.preference() !== null);

  /** `true` cuando el tema oscuro está activo. */
  readonly isDark = computed(() => this.resolvedModeState() === 'dark');

  constructor() {
    this.watchSystemPreference();

    // La última marca se aplica ya, sin esperar a la API; al cargar la empresa
    // se reemplaza por la vigente.
    const stored = this.readStoredBrand();

    if (stored) {
      this.applyColors(stored);
    } else {
      this.applyMode(this.mode());
    }
  }

  /**
   * Aplica el branding de un tenant: colores de marca, radio base, favicon,
   * color de interfaz (PWA) y modo de tema. La recuerda para el próximo
   * arranque, salvo en páginas públicas que pueden ser de otra empresa.
   */
  applyBranding(branding: TenantBranding, { remember = true } = {}): void {
    if (remember) {
      this.storage.write<StoredBrand>(STORAGE_KEYS.themeBrand, {
        colors: branding.colors,
        borderRadius: branding.borderRadius,
        themeMode: branding.themeMode,
      });
    }

    this.applyFavicon(branding);
    this.applyColors(branding);
  }

  /** Icono de la pestaña: el propio de la empresa, su logo o, si no tiene, el genérico. */
  applyFavicon(branding: Pick<TenantBranding, 'faviconUrl' | 'logoUrl'> | null): void {
    const link = this.document.querySelector<HTMLLinkElement>(FAVICON_SELECTOR);
    const href = branding?.faviconUrl || faviconFrom(branding?.logoUrl) || this.defaultFaviconHref;

    if (link && href) {
      link.href = href;
    }
  }

  private applyColors(branding: StoredBrand): void {
    this.appliedBranding.set(branding);

    this.setVariable(THEME_CSS_VARIABLES.primary, branding.colors.primary);
    this.setVariable(THEME_CSS_VARIABLES.secondary, branding.colors.secondary);
    this.setVariable(THEME_CSS_VARIABLES.accent, branding.colors.accent);
    this.setVariable(THEME_CSS_VARIABLES.success, branding.colors.success);
    this.setVariable(THEME_CSS_VARIABLES.warning, branding.colors.warning);
    this.setVariable(THEME_CSS_VARIABLES.danger, branding.colors.danger);

    this.setForeground(THEME_CSS_VARIABLES.onPrimary, branding.colors.primary);
    this.setForeground(THEME_CSS_VARIABLES.onSuccess, branding.colors.success);
    this.setForeground(THEME_CSS_VARIABLES.onDanger, branding.colors.danger);

    if (branding.borderRadius) {
      this.setVariable(THEME_CSS_VARIABLES.radiusBase, branding.borderRadius);
    }

    this.applyThemeColor(branding.colors.primary);

    // El branding sugiere el modo de la empresa; si el usuario ya eligió el
    // suyo, su preferencia prevalece (y sigue vigente entre sesiones).
    if (this.preference() === null && branding.themeMode) {
      this.mode.set(branding.themeMode);
    }

    this.applyMode(this.mode());
  }

  /** Cambia el modo de tema y persiste la preferencia del usuario. */
  setThemeMode(mode: ThemeMode): void {
    this.preference.set(mode);
    this.mode.set(mode);
    this.storage.write(STORAGE_KEYS.themeMode, mode);
    this.applyMode(mode);
  }

  /** Olvida la elección personal: vuelve a seguir el modo propuesto por la empresa. */
  clearPreference(): void {
    this.preference.set(null);
    this.storage.remove(STORAGE_KEYS.themeMode);
    this.mode.set(this.appliedBranding()?.themeMode ?? DEFAULT_THEME_MODE);
    this.applyMode(this.mode());
  }

  /**
   * Restablece los valores por defecto definidos en SCSS y olvida la marca guardada.
   * Se usa en el área de plataforma, que no pertenece a ninguna empresa.
   */
  reset(): void {
    this.appliedBranding.set(null);
    this.storage.remove(STORAGE_KEYS.themeBrand);

    for (const variable of Object.values(THEME_CSS_VARIABLES)) {
      this.document.documentElement.style.removeProperty(variable);
    }

    this.applyFavicon(null);
    this.applyThemeColor(this.defaultThemeColor);
    this.applyMode(this.mode());
  }

  private applyMode(mode: ThemeMode): void {
    const resolved: ResolvedThemeMode =
      mode === 'system' ? (this.systemPrefersDark() ? 'dark' : 'light') : mode;

    this.resolvedModeState.set(resolved);
    this.document.documentElement.setAttribute(THEME_MODE_ATTRIBUTE, resolved);
  }

  private watchSystemPreference(): void {
    const query = this.createMediaQuery();

    if (!query) {
      return;
    }

    const listener = (): void => {
      if (this.mode() === 'system') {
        this.applyMode('system');
      }
    };

    query.addEventListener('change', listener);
    this.destroyRef.onDestroy(() => query.removeEventListener('change', listener));
  }

  private systemPrefersDark(): boolean {
    return this.createMediaQuery()?.matches ?? false;
  }

  /** `matchMedia` no existe en todos los entornos (tests, navegadores antiguos). */
  private createMediaQuery(): MediaQueryList | null {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return null;
    }

    return window.matchMedia('(prefers-color-scheme: dark)');
  }

  private setVariable(variable: ThemeCssVariable, value: string): void {
    this.document.documentElement.style.setProperty(variable, value);
  }

  /** Publica el color de texto que mejor se lee sobre `background`. */
  private setForeground(variable: ThemeCssVariable, background: string): void {
    const foreground = readableForeground(background);

    if (foreground) {
      this.setVariable(variable, foreground);
    }
  }

  private applyThemeColor(color: string | null): void {
    const meta = this.document.querySelector<HTMLMetaElement>(THEME_COLOR_META_SELECTOR);

    if (!meta) {
      return;
    }

    if (color) {
      meta.content = color;

      return;
    }

    meta.removeAttribute('content');
  }

  private readAttribute(selector: string, attribute: string): string | null {
    const element = this.document.querySelector(selector);

    return element?.getAttribute(attribute) ?? null;
  }

  /** Marca guardada, o `null` si no hay o algún color no es válido. */
  private readStoredBrand(): StoredBrand | null {
    const stored = this.storage.read<StoredBrand>(STORAGE_KEYS.themeBrand);
    const colors = stored?.colors;

    if (!colors) {
      return null;
    }

    const values = [
      colors.primary,
      colors.secondary,
      colors.accent,
      colors.success,
      colors.warning,
      colors.danger,
    ];

    return values.every((value) => typeof value === 'string' && parseHexColor(value) !== null)
      ? stored
      : null;
  }

  private readStoredMode(): ThemeMode | null {
    const stored = this.storage.read<ThemeMode>(STORAGE_KEYS.themeMode);

    if (stored === 'light' || stored === 'dark' || stored === 'system') {
      return stored;
    }

    this.logger.debug('Sin preferencia de tema almacenada; se usa la del sistema.');

    return null;
  }
}
