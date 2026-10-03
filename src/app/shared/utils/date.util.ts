/** Formateadores de fecha y hora localizados. */

const MILLISECONDS_PER_MINUTE = 60_000;
const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;
const MINUTES_PER_DAY = MINUTES_PER_HOUR * HOURS_PER_DAY;
const MINUTES_PER_WEEK = MINUTES_PER_DAY * 7;

/** Opciones comunes: el idioma y la zona horaria los aporta el tenant. */
interface FormatContext {
  readonly locale: string;
  readonly timezone?: string;
}

/**
 * Tiempo relativo («hace 5 min», «ahora»).
 *
 * Se calcula a mano en lugar de delegar en `Intl.RelativeTimeFormat` para
 * controlar las abreviaturas y evitar diferencias entre navegadores. A partir
 * de una semana se muestra la fecha, que es más útil que «hace 23 días».
 */
export function formatRelativeTime(value: string | Date, context: FormatContext, now = new Date()): string {
  const date = toDate(value);
  const minutes = Math.round((now.getTime() - date.getTime()) / MILLISECONDS_PER_MINUTE);

  if (minutes < 1) {
    return 'ahora';
  }

  if (minutes < MINUTES_PER_HOUR) {
    return `hace ${minutes} min`;
  }

  if (minutes < MINUTES_PER_DAY) {
    return `hace ${Math.floor(minutes / MINUTES_PER_HOUR)} h`;
  }

  if (minutes < MINUTES_PER_WEEK) {
    return `hace ${Math.floor(minutes / MINUTES_PER_DAY)} d`;
  }

  return formatLongDate(date, context);
}

/** Fecha larga («26 de septiembre de 2026»). */
export function formatLongDate(value: string | Date, context: FormatContext): string {
  return format(toDate(value), context, { day: 'numeric', month: 'long', year: 'numeric' });
}

/** Fecha corta («12 jun 2026»). */
export function formatShortDate(value: string | Date, context: FormatContext): string {
  return format(toDate(value), context, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Hora corta («09:42»). */
export function formatTime(value: string | Date, context: FormatContext): string {
  return format(toDate(value), context, { hour: '2-digit', minute: '2-digit' });
}

/** Convierte la entrada en `Date` (acepta ISO o instancia). */
function toDate(value: string | Date): Date {
  return value instanceof Date ? value : new Date(value);
}

/**
 * Aplica `Intl.DateTimeFormat`.
 *
 * Si el tenant declara una zona horaria que el navegador no reconoce, se
 * reintenta sin ella en lugar de romper la vista.
 */
function format(
  date: Date,
  context: FormatContext,
  options: Intl.DateTimeFormatOptions,
): string {
  const withTimezone: Intl.DateTimeFormatOptions = context.timezone
    ? { ...options, timeZone: context.timezone }
    : options;

  try {
    return new Intl.DateTimeFormat(context.locale, withTimezone).format(date);
  } catch {
    return new Intl.DateTimeFormat(context.locale, options).format(date);
  }
}
