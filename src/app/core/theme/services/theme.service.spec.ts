import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';

import { APP_CONFIG } from '@core/config/services/app-config.service';
import { THEME_MODE_ATTRIBUTE } from '@core/theme/models/theme.model';
import { ThemeService } from '@core/theme/services/theme.service';
import type { AppConfig } from '@core/config/models/app-config.model';
import type { TenantBranding } from '@core/tenant/models/tenant-branding.model';

const TEST_CONFIG: AppConfig = {
  appName: 'Star Grow OS',
  version: '0.0.0-test',
  environment: 'development',
  apiUrl: 'http://localhost:3000/api',
  apiTimeoutMs: 1000,
  logging: { level: 'silent', enableConsole: false },
  features: { useMockBackend: true },
  tenant: {
    strategy: 'hostname',
    headerName: 'X-Tenant-Slug',
    defaultSlug: 'demo',
    reservedSubdomains: ['www'],
    queryParam: 'tenant',
  },
  pwa: { enabled: false, registrationStrategy: 'registerWhenStable:30000' },
};

const BRANDING: TenantBranding = {
  colors: {
    primary: '#123456',
    secondary: '#654321',
    accent: '#abcdef',
    success: '#16a34a',
    warning: '#d97706',
    danger: '#dc2626',
  },
  borderRadius: '1rem',
  themeMode: 'dark',
  faviconUrl: 'icons/icon-192x192.png',
};

const HEAD_MARKUP =
  '<meta name="theme-color" content="#4f46e5"><link rel="icon" href="favicon.ico">';

describe('ThemeService', () => {
  let head: HTMLHeadElement;
  let originalHead: string;

  beforeEach(() => {
    originalHead = document.head.innerHTML;
    document.head.innerHTML = HEAD_MARKUP;
    head = document.head;
    // La preferencia de tema persiste entre pruebas: se parte de cero.
    window.localStorage.removeItem('sgo.theme.mode');
    window.localStorage.removeItem('sgo.theme.brand');

    TestBed.configureTestingModule({
      providers: [{ provide: APP_CONFIG, useValue: TEST_CONFIG }],
    });
  });

  afterEach(() => {
    document.head.innerHTML = originalHead;
    document.documentElement.removeAttribute(THEME_MODE_ATTRIBUTE);
    document.documentElement.removeAttribute('style');
    TestBed.resetTestingModule();
  });

  function rootStyle(): CSSStyleDeclaration {
    return TestBed.inject(DOCUMENT).documentElement.style;
  }

  it('aplica los colores de marca como variables CSS', () => {
    const theme = TestBed.inject(ThemeService);

    theme.applyBranding(BRANDING);

    const style = rootStyle();
    expect(style.getPropertyValue('--color-primary')).toBe('#123456');
    expect(style.getPropertyValue('--color-secondary')).toBe('#654321');
    expect(style.getPropertyValue('--color-accent')).toBe('#abcdef');
    expect(style.getPropertyValue('--color-success')).toBe('#16a34a');
    expect(style.getPropertyValue('--color-warning')).toBe('#d97706');
    expect(style.getPropertyValue('--color-danger')).toBe('#dc2626');
  });

  it('aplica el radio base indicado por el branding', () => {
    const theme = TestBed.inject(ThemeService);

    theme.applyBranding(BRANDING);

    expect(rootStyle().getPropertyValue('--radius-base')).toBe('1rem');
  });

  it('calcula un color de texto legible sobre el color primario', () => {
    const theme = TestBed.inject(ThemeService);

    theme.applyBranding(BRANDING);

    expect(rootStyle().getPropertyValue('--color-on-primary')).toBe('#FFFFFF');
  });

  it('calcula por separado el texto sobre el color primario y los de estado', () => {
    const theme = TestBed.inject(ThemeService);

    theme.applyBranding({ ...BRANDING, colors: { ...BRANDING.colors, primary: '#FACC15' } });

    expect(rootStyle().getPropertyValue('--color-on-primary')).toBe('#000000');
    expect(rootStyle().getPropertyValue('--color-on-success')).toBe('#FFFFFF');
    expect(rootStyle().getPropertyValue('--color-on-danger')).toBe('#FFFFFF');
  });

  it('aplica el modo de tema solicitado por el branding', () => {
    const theme = TestBed.inject(ThemeService);

    theme.applyBranding(BRANDING);

    expect(theme.resolvedMode()).toBe('dark');
    expect(theme.isDark()).toBe(true);
    expect(TestBed.inject(DOCUMENT).documentElement.getAttribute(THEME_MODE_ATTRIBUTE)).toBe(
      'dark',
    );
  });

  it('actualiza favicon y color de interfaz del navegador', () => {
    const theme = TestBed.inject(ThemeService);

    theme.applyBranding(BRANDING);

    const favicon = head.querySelector<HTMLLinkElement>('link[rel="icon"]');
    const themeColor = head.querySelector<HTMLMetaElement>('meta[name="theme-color"]');

    expect(favicon?.getAttribute('href')).toBe('icons/icon-192x192.png');
    expect(themeColor?.getAttribute('content')).toBe('#123456');
  });

  it('sin favicon propio usa el logo de la empresa y, si no tiene, el genérico', () => {
    const theme = TestBed.inject(ThemeService);
    const href = () => head.querySelector('link[rel="icon"]')?.getAttribute('href') ?? '';
    const logoUrl = 'data:image/png;base64,iVBORw0K';

    theme.applyBranding({ ...BRANDING, faviconUrl: undefined, logoUrl });
    expect(href()).toMatch(/^data:image\/svg\+xml,/);
    expect(decodeURIComponent(href())).toContain(`href="${logoUrl}"`);

    theme.applyFavicon({ logoUrl: 'https://x.test/logo.png' });
    expect(href()).toBe('https://x.test/logo.png');

    theme.applyFavicon({ logoUrl: '' });
    expect(href()).toBe('favicon.ico');
  });

  it('al arrancar conserva el icono que puso index.html y recuerda cuál es el genérico', () => {
    const link = head.querySelector<HTMLLinkElement>('link[rel="icon"]')!;
    link.setAttribute('data-default', 'icons/icon.svg');
    link.setAttribute('href', 'data:image/svg+xml,logo');
    window.localStorage.setItem('sgo.theme.brand', JSON.stringify(BRANDING));

    const theme = TestBed.inject(ThemeService);
    expect(link.getAttribute('href')).toBe('data:image/svg+xml,logo');

    theme.reset();
    expect(link.getAttribute('href')).toBe('icons/icon.svg');
  });

  it('restablece los valores por defecto al hacer reset', () => {
    const theme = TestBed.inject(ThemeService);

    theme.applyBranding(BRANDING);
    theme.reset();

    const favicon = head.querySelector<HTMLLinkElement>('link[rel="icon"]');
    const themeColor = head.querySelector<HTMLMetaElement>('meta[name="theme-color"]');

    expect(rootStyle().getPropertyValue('--color-primary')).toBe('');
    expect(rootStyle().getPropertyValue('--radius-base')).toBe('');
    expect(theme.branding()).toBeNull();
    expect(favicon?.getAttribute('href')).toBe('favicon.ico');
    expect(themeColor?.getAttribute('content')).toBe('#4f46e5');
  });

  it('aplica al arrancar la última marca guardada', () => {
    window.localStorage.setItem('sgo.theme.brand', JSON.stringify(BRANDING));

    TestBed.inject(ThemeService);

    expect(rootStyle().getPropertyValue('--color-primary')).toBe('#123456');
  });

  it('actualiza la marca guardada cuando cambia el color', () => {
    const theme = TestBed.inject(ThemeService);

    theme.applyBranding(BRANDING);
    theme.applyBranding({ ...BRANDING, colors: { ...BRANDING.colors, primary: '#0284C7' } });

    const stored = JSON.parse(window.localStorage.getItem('sgo.theme.brand') ?? '{}');
    expect(stored.colors.primary).toBe('#0284C7');
  });

  it('puede aplicar una marca sin recordarla', () => {
    TestBed.inject(ThemeService).applyBranding(BRANDING, { remember: false });

    expect(rootStyle().getPropertyValue('--color-primary')).toBe('#123456');
    expect(window.localStorage.getItem('sgo.theme.brand')).toBeNull();
  });

  it('ignora una marca guardada con colores inválidos', () => {
    window.localStorage.setItem('sgo.theme.brand', '{"colors":{"primary":"rojo"}}');

    const theme = TestBed.inject(ThemeService);

    expect(theme.branding()).toBeNull();
    expect(rootStyle().getPropertyValue('--color-primary')).toBe('');
  });

  it('reset olvida la marca guardada', () => {
    const theme = TestBed.inject(ThemeService);

    theme.applyBranding(BRANDING);
    theme.reset();

    expect(window.localStorage.getItem('sgo.theme.brand')).toBeNull();
  });

  it('persiste el modo de tema elegido por el usuario', () => {
    const theme = TestBed.inject(ThemeService);

    theme.setThemeMode('light');

    expect(theme.themeMode()).toBe('light');
    expect(theme.resolvedMode()).toBe('light');
    expect(window.localStorage.getItem('sgo.theme.mode')).toBe('"light"');
  });

  it('recupera la preferencia guardada al arrancar', () => {
    window.localStorage.setItem('sgo.theme.mode', '"dark"');

    const theme = TestBed.inject(ThemeService);

    expect(theme.themeMode()).toBe('dark');
    expect(theme.isDark()).toBe(true);
  });

  it('la preferencia del usuario prevalece sobre el modo propuesto por el branding', () => {
    window.localStorage.setItem('sgo.theme.mode', '"light"');

    const theme = TestBed.inject(ThemeService);

    theme.applyBranding({ ...BRANDING, themeMode: 'dark' });

    expect(theme.themeMode()).toBe('light');
    expect(theme.isDark()).toBe(false);
  });

  it('usa el modo del branding mientras el usuario no elija el suyo', () => {
    const theme = TestBed.inject(ThemeService);

    theme.applyBranding({ ...BRANDING, themeMode: 'system' });

    expect(theme.themeMode()).toBe('system');
  });
});
