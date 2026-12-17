import { Injectable, signal } from '@angular/core';

export interface DatePreferences {
  readonly timezone: string;
  readonly dateFormat: string;
}

/** Fechas como cada persona las eligió en Configuración → Preferencias. */
@Injectable({ providedIn: 'root' })
export class DateFormatService {
  readonly preferences = signal<DatePreferences>({ timezone: 'America/Bogota', dateFormat: 'DD/MM/YYYY' });

  date(value: string | Date | null | undefined): string {
    const parts = this.parts(value);
    if (!parts) return '';
    const { year, month, day } = parts as { year: string; month: string; day: string };
    switch (this.preferences().dateFormat) {
      case 'YYYY-MM-DD':
        return `${year}-${month}-${day}`;
      case 'MM/DD/YYYY':
        return `${month}/${day}/${year}`;
      default:
        return `${day}/${month}/${year}`;
    }
  }

  time(value: string | Date | null | undefined): string {
    const parts = this.parts(value);
    return parts ? `${parts['hour']}:${parts['minute']}` : '';
  }

  dateTime(value: string | Date | null | undefined): string {
    const date = this.date(value);
    return date ? `${date}, ${this.time(value)}` : '';
  }

  private parts(value: string | Date | null | undefined): Record<string, string> | null {
    if (!value) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    // Una fecha sin hora es un día del calendario: no se corre con la zona horaria.
    const dayOnly = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
    const format = new Intl.DateTimeFormat('en-GB', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZone: dayOnly ? 'UTC' : this.preferences().timezone,
    });
    return Object.fromEntries(format.formatToParts(date).map((part) => [part.type, part.value]));
  }
}
