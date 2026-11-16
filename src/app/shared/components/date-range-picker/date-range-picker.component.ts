import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Output,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';

import { IconComponent } from '@shared/components/icon/icon.component';
import type { CalendarDay, DateRangePreset, DateRangeValue } from './date-range-picker.model';
export type { CalendarDay, DateRangePreset, DateRangeValue };

export const MONTH_NAMES_ES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

export const WEEK_DAYS_ES = ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá'];

export function parseStandardDate(val: string | Date | undefined, fallback = new Date()): Date {
  if (!val) return fallback;
  if (val instanceof Date) return isNaN(val.getTime()) ? fallback : val;
  const direct = new Date(val);
  if (!isNaN(direct.getTime())) return direct;

  const parts = val.replace(',', '').split(' ');
  if (parts.length >= 2) {
    const day = parseInt(parts[0], 10);
    const monthStr = parts[1].toLowerCase();
    const monthIdx = MONTH_NAMES_ES.findIndex((m) =>
      m.toLowerCase().startsWith(monthStr.slice(0, 3)),
    );
    const year = parts[2] ? parseInt(parts[2], 10) : new Date().getFullYear();
    if (!isNaN(day) && monthIdx !== -1) {
      return new Date(year, monthIdx, day);
    }
  }
  return fallback;
}

export function formatStandardDate(date: Date): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = MONTH_NAMES_ES[date.getMonth()];
  const year = date.getFullYear();
  return `${day} ${month}, ${year}`;
}

@Component({
  selector: 'sg-date-range-picker',
  standalone: true,
  imports: [IconComponent],
  templateUrl: './date-range-picker.component.html',
  styleUrl: './date-range-picker.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DateRangePickerComponent {
  private readonly elementRef = inject(ElementRef);

  readonly initialStartDate = input<Date | string | undefined>();
  readonly initialEndDate = input<Date | string | undefined>();
  readonly labelPrefix = input<string>('Fecha: ');
  readonly fullWidth = input<boolean>(false);
  readonly align = input<'left' | 'right'>('left');

  @Output() readonly rangeChange = new EventEmitter<DateRangeValue>();

  protected readonly isOpen = signal(false);
  protected readonly currentViewDate = signal(new Date());

  protected readonly selectedStartDate = signal<Date>(this.calculateDefaultStart());
  protected readonly selectedEndDate = signal<Date>(new Date());
  protected readonly activePresetId = signal<string | null>('1w');

  protected readonly weekDays = WEEK_DAYS_ES;

  protected readonly presets: readonly DateRangePreset[] = [
    {
      id: '1w',
      label: 'Hace 1 semana',
      getRange: () => {
        const end = new Date();
        const start = new Date();
        start.setDate(end.getDate() - 7);
        return { startDate: start, endDate: end };
      },
    },
    {
      id: '1m',
      label: 'Hace 1 mes',
      getRange: () => {
        const end = new Date();
        const start = new Date();
        start.setMonth(end.getMonth() - 1);
        return { startDate: start, endDate: end };
      },
    },
    {
      id: '5m',
      label: 'Hace 5 meses',
      getRange: () => {
        const end = new Date();
        const start = new Date();
        start.setMonth(end.getMonth() - 5);
        return { startDate: start, endDate: end };
      },
    },
  ];

  constructor() {
    effect(
      () => {
        const initStart = this.initialStartDate();
        const initEnd = this.initialEndDate();
        if (initStart && initEnd) {
          const start = parseStandardDate(initStart, this.calculateDefaultStart());
          const end = parseStandardDate(initEnd, new Date());
          const curStart = this.selectedStartDate();
          const curEnd = this.selectedEndDate();

          if (start.getTime() !== curStart.getTime() || end.getTime() !== curEnd.getTime()) {
            this.selectedStartDate.set(start);
            this.selectedEndDate.set(end);
            this.currentViewDate.set(new Date(end));
            this.activePresetId.set(null);
          }
        }
      },
      { allowSignalWrites: true },
    );
  }

  private calculateDefaultStart(): Date {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d;
  }

  protected readonly currentMonthLabel = computed(() => {
    const view = this.currentViewDate();
    return `${MONTH_NAMES_ES[view.getMonth()]} ${view.getFullYear()}`;
  });

  protected readonly formattedRangeLabel = computed(() => {
    const start = this.selectedStartDate();
    const end = this.selectedEndDate();
    const prefix = this.labelPrefix();

    return `${prefix}${formatStandardDate(start)} - ${formatStandardDate(end)}`;
  });

  protected readonly calendarDays = computed<readonly CalendarDay[]>(() => {
    const view = this.currentViewDate();
    const year = view.getFullYear();
    const month = view.getMonth();

    const firstDayOfMonth = new Date(year, month, 1);
    const startDayOfWeek = firstDayOfMonth.getDay();

    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const start = this.normalizeDate(this.selectedStartDate());
    const end = this.normalizeDate(this.selectedEndDate());

    const result: CalendarDay[] = [];

    // Previous month padding days
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, daysInPrevMonth - i);
      result.push(this.createCalendarDay(d, false, today, start, end));
    }

    // Current month days
    for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
      const d = new Date(year, month, dayNum);
      result.push(this.createCalendarDay(d, true, today, start, end));
    }

    // Next month padding days to complete grid
    const remaining = (7 - (result.length % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
      const d = new Date(year, month + 1, i);
      result.push(this.createCalendarDay(d, false, today, start, end));
    }

    return result;
  });

  private createCalendarDay(
    d: Date,
    isCurrentMonth: boolean,
    today: Date,
    start: Date,
    end: Date,
  ): CalendarDay {
    const normalized = this.normalizeDate(d);
    const time = normalized.getTime();
    const startTime = start.getTime();
    const endTime = end.getTime();

    const isRangeStart = time === startTime;
    const isRangeEnd = time === endTime;
    const isInRange = time > startTime && time < endTime;
    const isSelected = isRangeStart || isRangeEnd;

    return {
      date: d,
      dayNumber: d.getDate(),
      isCurrentMonth,
      isToday: time === today.getTime(),
      isSelected,
      isRangeStart,
      isRangeEnd,
      isInRange,
    };
  }

  private normalizeDate(d: Date): Date {
    const copy = new Date(d);
    copy.setHours(0, 0, 0, 0);
    return copy;
  }

  protected toggleOpen(event?: MouseEvent): void {
    if (event) {
      event.stopPropagation();
      event.preventDefault();
    }
    this.isOpen.update((v) => !v);
  }

  protected previousMonth(): void {
    const cur = new Date(this.currentViewDate());
    cur.setMonth(cur.getMonth() - 1);
    this.currentViewDate.set(cur);
  }

  protected nextMonth(): void {
    const cur = new Date(this.currentViewDate());
    cur.setMonth(cur.getMonth() + 1);
    this.currentViewDate.set(cur);
  }

  private isSelectingStart = true;

  protected selectDate(date: Date): void {
    this.activePresetId.set(null);

    if (this.isSelectingStart) {
      this.selectedStartDate.set(date);
      this.selectedEndDate.set(date);
      this.isSelectingStart = false;
    } else {
      const start = this.selectedStartDate();
      if (date.getTime() < start.getTime()) {
        this.selectedStartDate.set(date);
        this.selectedEndDate.set(start);
      } else {
        this.selectedEndDate.set(date);
      }
      this.isSelectingStart = true;
      this.emitChange();
    }
  }

  protected applyPreset(preset: DateRangePreset): void {
    const { startDate, endDate } = preset.getRange();
    this.selectedStartDate.set(startDate);
    this.selectedEndDate.set(endDate);
    this.currentViewDate.set(new Date(endDate));
    this.activePresetId.set(preset.id);
    this.isSelectingStart = true;
    this.emitChange();
  }

  private emitChange(): void {
    const start = this.selectedStartDate();
    const end = this.selectedEndDate();

    this.rangeChange.emit({
      startDate: start,
      endDate: end,
      label: this.formattedRangeLabel(),
      startFormatted: formatStandardDate(start),
      endFormatted: formatStandardDate(end),
    });
  }

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    if (!this.isOpen()) return;
    const target = event.target as HTMLElement;
    if (!this.elementRef.nativeElement.contains(target)) {
      this.isOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.isOpen()) {
      this.isOpen.set(false);
    }
  }
}
