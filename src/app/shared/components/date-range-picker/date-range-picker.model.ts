export interface DateRangeValue {
  readonly startDate: Date;
  readonly endDate: Date;
  readonly label: string;
  readonly startFormatted: string;
  readonly endFormatted: string;
}

export interface DateRangePreset {
  readonly id: string;
  readonly label: string;
  readonly getRange: () => { startDate: Date; endDate: Date };
}

export interface CalendarDay {
  readonly date: Date;
  readonly dayNumber: number;
  readonly isCurrentMonth: boolean;
  readonly isToday: boolean;
  readonly isSelected: boolean;
  readonly isRangeStart: boolean;
  readonly isRangeEnd: boolean;
  readonly isInRange: boolean;
}
