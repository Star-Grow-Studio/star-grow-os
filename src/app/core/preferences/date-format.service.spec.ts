import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { DateFormatService } from './date-format.service';

describe('DateFormatService', () => {
  it('usa la zona y el formato elegidos, sin correr las fechas sin hora', () => {
    const dates = TestBed.inject(DateFormatService);
    expect(dates.dateTime('2026-12-16T03:30:00Z')).toBe('15/12/2026, 22:30');
    expect(dates.date('2026-12-16')).toBe('16/12/2026');

    dates.preferences.set({ timezone: 'UTC', dateFormat: 'YYYY-MM-DD' });
    expect(dates.dateTime('2026-12-16T03:30:00Z')).toBe('2026-12-16, 03:30');
    expect(dates.date(null)).toBe('');
  });
});
