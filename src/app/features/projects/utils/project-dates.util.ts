/**
 * Fechas de proyecto.
 *
 * El dominio y la API usan fechas "de calendario" `YYYY-MM-DD`, sin hora ni zona.
 * Nunca se pasan por `new Date('YYYY-MM-DD')`: eso se interpreta como UTC y en
 * zonas al oeste de Greenwich muestra el día anterior. Todo se construye con
 * componentes locales.
 */

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

const MONTHS_LONG = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
] as const;

/** `YYYY-MM-DD` → `Date` local a medianoche; `null` si no es una fecha real. */
export function isoToDate(iso: string | null | undefined): Date | null {
  const match = typeof iso === 'string' ? ISO_DATE.exec(iso) : null;
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]) - 1, Number(match[3])];
  const date = new Date(year, month, day);
  const isReal = date.getFullYear() === year && date.getMonth() === month && date.getDate() === day;
  return isReal ? date : null;
}

/** `Date` local → `YYYY-MM-DD` usando su día de calendario local. */
export function dateToIso(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Fecha de hoy (local) en ISO. */
export function todayIso(now: Date = new Date()): string {
  return dateToIso(now);
}

/** `2026-10-02` → `02 Octubre, 2026`. Devuelve `''` si la fecha no es válida. */
export function formatProjectDate(iso: string | null | undefined): string {
  const date = isoToDate(iso);
  if (!date) return '';
  const day = String(date.getDate()).padStart(2, '0');
  return `${day} ${MONTHS_LONG[date.getMonth()]}, ${date.getFullYear()}`;
}
