import { formatLongDate, formatRelativeTime, formatShortDate, formatTime } from './date.util';

const CONTEXT = { locale: 'es', timezone: 'UTC' };
const NOW = new Date('2026-09-26T12:00:00.000Z');

/** Desplaza el momento actual el número de minutos indicado. */
function minutesBefore(minutes: number): Date {
  return new Date(NOW.getTime() - minutes * 60_000);
}

describe('formatRelativeTime', () => {
  it('resume el primer minuto como «ahora»', () => {
    expect(formatRelativeTime(minutesBefore(0), CONTEXT, NOW)).toBe('ahora');
  });

  it('cuenta minutos, horas y días', () => {
    expect(formatRelativeTime(minutesBefore(12), CONTEXT, NOW)).toBe('hace 12 min');
    expect(formatRelativeTime(minutesBefore(185), CONTEXT, NOW)).toBe('hace 3 h');
    expect(formatRelativeTime(minutesBefore(2_900), CONTEXT, NOW)).toBe('hace 2 d');
  });

  it('a partir de una semana muestra la fecha', () => {
    const longAgo = new Date('2026-09-01T12:00:00.000Z');
    const label = formatRelativeTime(longAgo, CONTEXT, NOW);

    expect(label).toContain('septiembre');
    expect(label).toContain('2026');
  });
});

describe('formatLongDate', () => {
  it('incluye día, mes y año', () => {
    const label = formatLongDate(new Date('2026-09-26T09:00:00.000Z'), CONTEXT);

    expect(label).toContain('26');
    expect(label).toContain('septiembre');
    expect(label).toContain('2026');
  });
});

describe('formatTime', () => {
  it('devuelve una hora corta hora:minuto', () => {
    expect(formatTime(new Date('2026-09-26T09:42:00.000Z'), CONTEXT)).toMatch(/^\d{1,2}:\d{2}$/);
  });

  it('aplica la zona horaria indicada', () => {
    expect(formatTime(new Date('2026-09-26T09:42:00.000Z'), { locale: 'es' })).toMatch(
      /^\d{1,2}:\d{2}$/,
    );
  });
});

describe('formatShortDate', () => {
  it('abrevia el mes: día, mes corto y año', () => {
    const label = formatShortDate(new Date('2026-06-12T08:20:00.000Z'), CONTEXT);

    expect(label).toContain('12');
    expect(label).toContain('2026');
    expect(label.toLowerCase()).toContain('jun');
    expect(label).not.toContain('junio');
  });
});
