/**
 * Utilidades de color sin dependencias externas.
 *
 * Se usan para derivar el color de texto legible sobre los colores de marca del
 * tenant (ThemeService) y para generar paletas en el backend simulado.
 */

/** Color en formato RGB (canales 0-255). */
export interface RgbColor {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

const HEX_PATTERN = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;
const RGB_CHANNEL_MAX = 255;
const WHITE = '#FFFFFF';
const BLACK = '#000000';
const WHITE_RGB: RgbColor = { r: 255, g: 255, b: 255 };
const BLACK_RGB: RgbColor = { r: 0, g: 0, b: 0 };

/** Patrón de color hexadecimal aceptado por formularios y validaciones. */
export const HEX_COLOR_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

/** Interpreta un color hexadecimal (`#rgb` o `#rrggbb`). Devuelve `null` si no es válido. */
export function parseHexColor(value: string): RgbColor | null {
  const match = HEX_PATTERN.exec(value.trim());

  if (!match) {
    return null;
  }

  const hex = match[1] ?? '';
  const normalized =
    hex.length === 3
      ? `${hex[0]}${hex[0]}${hex[1]}${hex[1]}${hex[2]}${hex[2]}`
      : hex;

  return {
    r: Number.parseInt(normalized.slice(0, 2), 16),
    g: Number.parseInt(normalized.slice(2, 4), 16),
    b: Number.parseInt(normalized.slice(4, 6), 16),
  };
}

/** Convierte un color RGB a hexadecimal (`#RRGGBB`). */
export function toHexColor(color: RgbColor): string {
  const channel = (value: number): string =>
    Math.round(Math.min(Math.max(value, 0), RGB_CHANNEL_MAX))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();

  return `#${channel(color.r)}${channel(color.g)}${channel(color.b)}`;
}

/**
 * Convierte HSL a hexadecimal.
 * `hue` en grados (0-360), `saturation` y `lightness` en porcentaje (0-100).
 */
export function hslToHex(hue: number, saturation: number, lightness: number): string {
  const s = saturation / 100;
  const l = lightness / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const h = (((hue % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((h % 2) - 1));
  const m = l - c / 2;

  const [r, g, b] =
    h < 1
      ? [c, x, 0]
      : h < 2
        ? [x, c, 0]
        : h < 3
          ? [0, c, x]
          : h < 4
            ? [0, x, c]
            : h < 5
              ? [x, 0, c]
              : [c, 0, x];

  return toHexColor({
    r: (r + m) * RGB_CHANNEL_MAX,
    g: (g + m) * RGB_CHANNEL_MAX,
    b: (b + m) * RGB_CHANNEL_MAX,
  });
}

/** Luminancia relativa según WCAG 2.1. */
export function relativeLuminance(color: RgbColor): number {
  const linearize = (channel: number): number => {
    const value = channel / RGB_CHANNEL_MAX;

    return value <= 0.03928 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
  };

  return (
    0.2126 * linearize(color.r) + 0.7152 * linearize(color.g) + 0.0722 * linearize(color.b)
  );
}

/** Relación de contraste entre dos colores (1 a 21). */
export function contrastRatio(first: RgbColor, second: RgbColor): number {
  const lighter = Math.max(relativeLuminance(first), relativeLuminance(second));
  const darker = Math.min(relativeLuminance(first), relativeLuminance(second));

  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Luminancia que percibe el ojo en una pantalla, según APCA. Los tonos casi
 * negros se aclaran un poco para imitar el destello de la pantalla.
 */
function perceivedLuminance(color: RgbColor): number {
  const channel = (value: number): number => Math.pow(value / RGB_CHANNEL_MAX, 2.4);
  const luminance =
    0.2126729 * channel(color.r) + 0.7151522 * channel(color.g) + 0.072175 * channel(color.b);

  return luminance < 0.022 ? luminance + Math.pow(0.022 - luminance, 1.414) : luminance;
}

/**
 * Contraste percibido de un texto sobre un fondo (APCA 0.1.9), de 0 a ~108.
 *
 * A diferencia de la relación WCAG 2.1, distingue texto claro sobre fondo oscuro
 * de texto oscuro sobre fondo claro. WCAG sobrevalora el negro sobre colores
 * saturados de tono medio (celeste, verde, naranja), donde el blanco se lee mejor.
 */
export function perceivedContrast(text: RgbColor, background: RgbColor): number {
  const textY = perceivedLuminance(text);
  const backgroundY = perceivedLuminance(background);
  const contrast =
    backgroundY > textY
      ? Math.pow(backgroundY, 0.56) - Math.pow(textY, 0.57)
      : Math.pow(textY, 0.62) - Math.pow(backgroundY, 0.65);
  const scaled = contrast * 1.14;

  return scaled < 0.1 ? 0 : (scaled - 0.027) * 100;
}

/**
 * Devuelve el color de texto (`#FFFFFF` o `#000000`) que mejor se lee sobre el
 * fondo indicado, según el contraste percibido. Devuelve `null` si el color de
 * fondo no se puede parsear, de modo que el llamador conserve el valor por defecto.
 */
export function readableForeground(background: string): string | null {
  const parsed = parseHexColor(background);

  if (!parsed) {
    return null;
  }

  return perceivedContrast(WHITE_RGB, parsed) >= perceivedContrast(BLACK_RGB, parsed)
    ? WHITE
    : BLACK;
}
