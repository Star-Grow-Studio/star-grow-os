import type { IconName } from '@shared/components/icon/icon-registry';

import type { Assignment } from '../services/assignments-api.service';

export interface DeadlineNote {
  readonly tone: 'neutral' | 'warning' | 'danger' | 'success';
  readonly icon: IconName;
  readonly label: string;
}

/** Días de calendario entre dos fechas `AAAA-MM-DD`, sin que influya el cambio de hora. */
const daysBetween = (from: string, to: string): number => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** Fecha local `AAAA-MM-DD`. */
function dayOf(date: Date): string {
  const pad = (value: number) => `${value}`.padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const days = (count: number): string => (count === 1 ? '1 día' : `${count} días`);

/** Cuánto falta para la fecha límite, o cómo se cumplió. `null` si está cancelada. */
export function deadlineNote(
  item: Pick<Assignment, 'status' | 'dueDate' | 'completedAt'>,
  now = new Date(),
): DeadlineNote | null {
  if (item.status === 'cancelled') return null;

  if (item.status === 'completed') {
    const late = item.completedAt ? daysBetween(item.dueDate, dayOf(new Date(item.completedAt))) : 0;
    return late > 0
      ? { tone: 'warning', icon: 'check-circle', label: `Completada ${days(late)} tarde` }
      : { tone: 'success', icon: 'check-circle', label: 'Completada a tiempo' };
  }

  const left = daysBetween(dayOf(now), item.dueDate);
  if (left < 0) return { tone: 'danger', icon: 'alert-circle', label: `Venció hace ${days(-left)}` };
  if (left === 0) return { tone: 'warning', icon: 'clock', label: 'Vence hoy' };
  if (left === 1) return { tone: 'warning', icon: 'clock', label: 'Vence mañana' };
  return { tone: 'neutral', icon: 'clock', label: `Quedan ${days(left)}` };
}
