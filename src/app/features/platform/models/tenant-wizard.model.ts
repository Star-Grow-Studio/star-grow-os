import type { ThemeMode } from '@core/theme/models/theme.model';
import type { BrandColors } from '@core/tenant/models/tenant-branding.model';
import type { SelectOption } from '@shared/components/select/select.component';

import { PLATFORM_DOMAIN } from './tenant-summary.model';

/** Identificadores de los pasos del asistente. */
export type TenantWizardStepId =
  | 'information'
  | 'identity'
  | 'plan'
  | 'features'
  | 'configuration'
  | 'domain'
  | 'review';

/** Paso del asistente. */
export interface TenantWizardStep {
  readonly id: TenantWizardStepId;
  readonly label: string;
  readonly description: string;
}

/** Onboarding de alta/edición de empresa. */
export const TENANT_WIZARD_STEPS: readonly TenantWizardStep[] = [
  { id: 'information', label: 'Información', description: 'Datos de la empresa' },
  { id: 'identity', label: 'Identidad', description: 'Marca y colores' },
  { id: 'plan', label: 'Plan', description: 'Alcance comercial' },
  { id: 'features', label: 'Funcionalidades', description: 'Módulos activos' },
  { id: 'configuration', label: 'Configuración', description: 'Límites y formato' },
  { id: 'domain', label: 'Dominio', description: 'Dirección de acceso' },
  { id: 'review', label: 'Revisar', description: 'Confirmación' },
];

/** Paleta de marca sugerida. */
export interface BrandPreset {
  readonly id: string;
  readonly label: string;
  readonly colors: BrandColors;
}

/** Paletas de ayuda: el tenant siempre puede personalizarlas después. */
export const BRAND_PRESETS: readonly BrandPreset[] = [
  {
    id: 'minimal',
    label: 'Minimal',
    colors: {
      primary: '#121826',
      secondary: '#363F4F',
      accent: '#9AA4B8',
      success: '#12A150',
      warning: '#D98218',
      danger: '#E23D3D',
    },
  },
  {
    id: 'ocean',
    label: 'Ocean',
    colors: {
      primary: '#0B6BCB',
      secondary: '#0B3B6F',
      accent: '#12B8CC',
      success: '#12A150',
      warning: '#D98218',
      danger: '#E23D3D',
    },
  },
  {
    id: 'corporate',
    label: 'Corporate',
    colors: {
      primary: '#6155E5',
      secondary: '#332C7C',
      accent: '#38D6E6',
      success: '#12A150',
      warning: '#D98218',
      danger: '#E23D3D',
    },
  },
  {
    id: 'energetic',
    label: 'Energetic',
    colors: {
      primary: '#E2483D',
      secondary: '#8C1D18',
      accent: '#F3A712',
      success: '#12A150',
      warning: '#D98218',
      danger: '#B3261E',
    },
  },
  {
    id: 'elegant',
    label: 'Elegant',
    colors: {
      primary: '#6E4BA8',
      secondary: '#2E2145',
      accent: '#C9A227',
      success: '#12A150',
      warning: '#D98218',
      danger: '#E23D3D',
    },
  },
];

/** Colores por defecto del alta (identidad de Star Grow OS). */
export const DEFAULT_BRAND_COLORS: BrandColors = {
  primary: '#6155E5',
  secondary: '#332C7C',
  accent: '#12B8CC',
  success: '#12A150',
  warning: '#D98218',
  danger: '#E23D3D',
};

/** Radios ofrecidos para la identidad visual. */
export const RADIUS_OPTIONS: readonly SelectOption[] = [
  { value: '0.375rem', label: 'Compacto' },
  { value: '0.75rem', label: 'Equilibrado' },
  { value: '1.25rem', label: 'Redondeado' },
];

/** Modos de tema soportados. */
export const THEME_MODE_OPTIONS: readonly { readonly value: ThemeMode; readonly label: string }[] = [
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
  { value: 'system', label: 'Según el sistema' },
];

/** Formatos regionales ofrecidos. */
export const LOCALE_OPTIONS: readonly SelectOption[] = [
  { value: 'es', label: 'Español (genérico)' },
  { value: 'es-CO', label: 'Español (Colombia)' },
  { value: 'es-MX', label: 'Español (México)' },
  { value: 'es-ES', label: 'Español (España)' },
  { value: 'en-US', label: 'Inglés (Estados Unidos)' },
];

export const TIMEZONE_OPTIONS: readonly SelectOption[] = [
  { value: 'UTC', label: 'UTC' },
  { value: 'America/Bogota', label: 'Bogotá (GMT-5)' },
  { value: 'America/Mexico_City', label: 'Ciudad de México (GMT-6)' },
  { value: 'America/Lima', label: 'Lima (GMT-5)' },
  { value: 'America/Santiago', label: 'Santiago (GMT-4)' },
  { value: 'America/Argentina/Buenos_Aires', label: 'Buenos Aires (GMT-3)' },
  { value: 'Europe/Madrid', label: 'Madrid (GMT+1)' },
];

export const CURRENCY_OPTIONS: readonly SelectOption[] = [
  { value: 'USD', label: 'USD · Dólar' },
  { value: 'COP', label: 'COP · Peso colombiano' },
  { value: 'MXN', label: 'MXN · Peso mexicano' },
  { value: 'EUR', label: 'EUR · Euro' },
  { value: 'CLP', label: 'CLP · Peso chileno' },
];

export const DATE_FORMAT_OPTIONS: readonly SelectOption[] = [
  { value: 'yyyy-MM-dd', label: '2026-12-31 (ISO)' },
  { value: 'dd/MM/yyyy', label: '31/12/2026' },
  { value: 'MM/dd/yyyy', label: '12/31/2026' },
  { value: 'd MMM yyyy', label: '31 dic 2026' },
];

/** Formato válido de slug/subdominio. */
export const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/;

const RESERVED_SUBDOMAINS: readonly string[] = [
  'www',
  'app',
  'api',
  'admin',
  'login',
  'status',
  'soporte',
  'docs',
];

/** Comprueba localmente si un subdominio está reservado por la plataforma. */
export function isReservedSubdomain(value: string): boolean {
  return RESERVED_SUBDOMAINS.includes(value);
}

/** Construye la URL completa de acceso de una empresa. */
export function tenantUrl(subdomain: string): string {
  return `${subdomain}.${PLATFORM_DOMAIN}`;
}
