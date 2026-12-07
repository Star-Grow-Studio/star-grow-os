import { dateToIso, formatProjectDate, isoToDate } from './project-dates.util';

describe('project-dates.util', () => {
  it('convierte ISO a Date local sin desplazar el día', () => {
    const date = isoToDate('2026-10-02');
    expect(date).not.toBeNull();
    expect([date!.getFullYear(), date!.getMonth(), date!.getDate()]).toEqual([2026, 9, 2]);
  });

  it('ida y vuelta: dateToIso(isoToDate(x)) === x', () => {
    for (const iso of ['2026-01-01', '2026-02-28', '2024-02-29', '2026-12-31']) {
      expect(dateToIso(isoToDate(iso)!)).toBe(iso);
    }
  });

  it('rechaza fechas inexistentes o con otro formato', () => {
    for (const bad of ['2026-02-30', '2026-13-01', '02/10/2026', '2026-10-02T05:00:00.000Z', '', null, undefined]) {
      expect(isoToDate(bad)).toBeNull();
    }
  });

  it('da formato legible en español', () => {
    expect(formatProjectDate('2026-10-02')).toBe('02 Octubre, 2026');
    expect(formatProjectDate('2026-01-15')).toBe('15 Enero, 2026');
  });

  it('devuelve vacío si la fecha no es válida', () => {
    expect(formatProjectDate('nope')).toBe('');
    expect(formatProjectDate(undefined)).toBe('');
  });
});
