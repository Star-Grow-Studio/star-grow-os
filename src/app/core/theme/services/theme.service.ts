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
import { readableForeground } from '@shared/utils/color.util';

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

  private readonly defaultFaviconHref = this.readAttribute(FAVICON_SELECTOR, 'href');
  private readonly defaultThemeColor = this.readAttribute(THEME_COLOR_META_SELECTOR, 'content');

  /** Branding actualmente aplicado (`null` cuando se usan los valores por defecto). */
  readonly branding = this.appliedBranding.asReadonly();

  /** Modo de tema seleccionado (incluye `system`). */
  readonly themeMode = this.mode.asReadonly();

  /** Modo de tema efectivo tras resolver la preferencia del sistema. */
  readonly resolvedMode = this.resolvedModeState.asReadonly();

  /** `true` cuando el tema oscuro está activo. */
  readonly isDark = computed(() => this.resolvedModeState() === 'dark');

  constructor() {
    this.watchSystemPreference();
    this.applyMode(this.mode());
  }

  /**
   * Aplica el branding de un tenant: colores de marca, radio base, favicon,
   * color de interfaz (PWA) y modo de tema.
   */
  applyBranding(branding: TenantBranding): void {
    this.appliedBranding.set(branding);
    this.setVariable(THEME_CSS_VARIABLES.primary, branding.colors.primary);
    this.setVariable(THEME_CSS_VARIABLES.secondary, branding.colors.secondary);
    this.setVariable(THEME_CSS_VARIABLES.accent, branding.colors.accent);
    this.setVariable(THEME_CSS_VARIABLES.success, branding.colors.success);
    this.setVariable(THEME_CSS_VARIABLES.warning, branding.colors.warning);
    this.setVariable(THEME_CSS_VARIABLES.danger, branding.colors.danger);

    const onPrimary = readableForeground(branding.colors.primary);

    if (onPrimary) {
      this.setVariable(THEME_CSS_VARIABLES.onPrimary, onPrimary);
    }

    if (branding.borderRadius) {
      this.setVariable(THEME_CSS_VARIABLES.radiusBase, branding.borderRadius);
    }

    this.applyFavicon(branding.faviconUrl);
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

  /**
   * Restablece los valores por defecto definidos en SCSS.
   * Se usa al cerrar sesión o cuando no hay tenant activo.
   */
  reset(): void {
    this.appliedBranding.set(null);

    for (const variable of Object.values(THEME_CSS_VARIABLES)) {
      this.document.documentElement.style.removeProperty(variable);
    }

    this.applyFavicon(undefined);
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

  private applyFavicon(url: string | undefined): void {
    const link = this.document.querySelector<HTMLLinkElement>(FAVICON_SELECTOR);

    if (!link) {
      return;
    }

    const href = url ?? this.defaultFaviconHref;

    if (href) {
      link.href = href;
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

  private readStoredMode(): ThemeMode | null {
    const stored = this.storage.read<ThemeMode>(STORAGE_KEYS.themeMode);

    if (stored === 'light' || stored === 'dark' || stored === 'system') {
      return stored;
    }

    this.logger.debug('Sin preferencia de tema almacenada; se usa la del sistema.');

    return null;
  }
}
