import { describe, expect, it } from 'vitest';

import { deadlineNote } from './deadline.util';

const NOW = new Date(2026, 11, 26, 23, 30);
const note = (dueDate: string, status = 'pending', completedAt: Date | null = null) =>
  deadlineNote({ dueDate, status: status as 'pending', completedAt: completedAt?.toISOString() ?? null }, NOW);

describe('deadlineNote', () => {
  it('cuenta días de calendario, no horas', () => {
    expect(note('2026-12-26')).toMatchObject({ tone: 'warning', label: 'Vence hoy' });
    expect(note('2026-12-27')).toMatchObject({ tone: 'warning', label: 'Vence mañana' });
    expect(note('2027-01-02')).toMatchObject({ tone: 'neutral', label: 'Quedan 7 días' });
    expect(note('2026-12-25')).toMatchObject({ tone: 'danger', label: 'Venció hace 1 día' });
  });

  it('completada dice si fue a tiempo; cancelada no tiene plazo', () => {
    expect(note('2026-12-22', 'completed', new Date(2026, 11, 22, 23, 0))?.label).toBe('Completada a tiempo');
    expect(note('2026-12-22', 'completed', new Date(2026, 11, 24, 8, 0))?.label).toBe('Completada 2 días tarde');
    expect(note('2026-12-22', 'cancelled')).toBeNull();
  });
});
