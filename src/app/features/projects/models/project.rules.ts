/**
 * Reglas de validación de proyecto compartidas por los formularios.
 * Espejan las del backend (`api-stos`), que sigue siendo la autoridad.
 */

/** Letras, números, `-` y `_`; debe empezar por letra o número; hasta 50 caracteres. */
export const PROJECT_CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,49}$/;

/** Comprobación ligera de forma (algo@dominio.ext); el backend valida con más rigor. */
export const PROJECT_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PROJECT_EMAIL_MAX_LENGTH = 254;

/** Radios que se pueden elegir para el perímetro donde se admiten evidencias. */
export const RADIUS_OPTIONS = [100, 150, 300, 500].map((meters) => ({
  value: String(meters),
  label: `${meters} metros`,
}));
export const DEFAULT_RADIUS_METERS = 150;
