import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  computed,
  inject,
  input,
  model,
  signal,
  viewChild,
} from '@angular/core';

import { MONTH_NAMES_ES } from '@shared/components/date-range-picker/date-range-picker.component';
import { IconComponent } from '@shared/components/icon/icon.component';

const WEEK_DAYS = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];
const PANEL_WIDTH = 288;
const PANEL_HEIGHT = 340;

/** `YYYY-MM-DD` en hora local, sin el salto de día que produce `toISOString`. */
export function toIsoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function fromIsoDate(value: string): Date | null {
  const [year, month, day] = value.split('-').map(Number);
  return year && month && day ? new Date(year, month - 1, day) : null;
}

/**
 * Selector de una fecha del design system; sustituye a `<input type="date">`.
 * El valor es `YYYY-MM-DD`, o `''` cuando no hay fecha.
 */
@Component({
  selector: 'sg-date-field',
  imports: [IconComponent],
  template: `
    <button
      #trigger
      type="button"
      class="date-field__trigger"
      [class.date-field__trigger--empty]="!value()"
      [id]="inputId()"
      [disabled]="disabled()"
      [attr.aria-label]="ariaLabel()"
      [attr.aria-expanded]="open()"
      aria-haspopup="dialog"
      (click)="toggle()"
    >
      <span>{{ label() }}</span>
      <sg-icon name="calendar" [size]="16" />
    </button>

    <!-- En la capa superior: ni los modales ni los paneles con scroll lo recortan. -->
    <div
      #panel
      class="date-field__panel"
      popover="manual"
      role="dialog"
      aria-label="Calendario"
      [style.top.px]="position().top"
      [style.left.px]="position().left"
      (click)="$event.preventDefault()"
    >
      @if (open()) {
        <header class="date-field__header">
          <button type="button" class="date-field__nav" aria-label="Mes anterior" (click)="move(-1)">
            <sg-icon name="chevron-left" [size]="16" />
          </button>
          <strong>{{ monthLabel() }}</strong>
          <button type="button" class="date-field__nav" aria-label="Mes siguiente" (click)="move(1)">
            <sg-icon name="chevron-right" [size]="16" />
          </button>
        </header>

        <div class="date-field__grid">
          @for (name of weekDays; track name) {
            <span class="date-field__weekday">{{ name }}</span>
          }
          @for (day of days(); track day.iso) {
            <button
              type="button"
              class="date-field__day"
              [class.date-field__day--muted]="!day.inMonth"
              [class.date-field__day--today]="day.iso === today"
              [class.date-field__day--selected]="day.iso === value()"
              [disabled]="day.disabled"
              [attr.aria-pressed]="day.iso === value()"
              (click)="select(day.iso)"
            >
              {{ day.number }}
            </button>
          }
        </div>

        <footer class="date-field__footer">
          <button type="button" class="date-field__link" [disabled]="isOutOfRange(today)" (click)="select(today)">
            Hoy
          </button>
          @if (clearable() && value()) {
            <button type="button" class="date-field__link" (click)="select('')">Quitar fecha</button>
          }
        </footer>
      }
    </div>
  `,
  styleUrl: './date-field.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DateFieldComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');

  readonly value = model('');
  readonly min = input('');
  readonly max = input('');
  readonly inputId = input<string | undefined>();
  readonly ariaLabel = input<string | undefined>();
  readonly placeholder = input('Seleccionar fecha');
  readonly disabled = input(false);
  readonly clearable = input(false);

  protected readonly weekDays = WEEK_DAYS;
  protected readonly today = toIsoDate(new Date());
  protected readonly open = signal(false);
  protected readonly position = signal({ top: 0, left: 0 });
  private readonly view = signal(new Date());

  protected readonly label = computed(() => {
    const date = fromIsoDate(this.value());
    if (!date) return this.placeholder();
    return `${date.getDate()} ${MONTH_NAMES_ES[date.getMonth()].slice(0, 3).toLowerCase()} ${date.getFullYear()}`;
  });

  protected readonly monthLabel = computed(
    () => `${MONTH_NAMES_ES[this.view().getMonth()]} ${this.view().getFullYear()}`,
  );

  /** Seis semanas fijas, empezando en lunes, para que el panel no cambie de alto. */
  protected readonly days = computed(() => {
    const view = this.view();
    const offset = (new Date(view.getFullYear(), view.getMonth(), 1).getDay() + 6) % 7;
    return Array.from({ length: 42 }, (_, i) => {
      const date = new Date(view.getFullYear(), view.getMonth(), 1 - offset + i);
      const iso = toIsoDate(date);
      return {
        iso,
        number: date.getDate(),
        inMonth: date.getMonth() === view.getMonth(),
        disabled: this.isOutOfRange(iso),
      };
    });
  });

  protected isOutOfRange(iso: string): boolean {
    return (!!this.min() && iso < this.min()) || (!!this.max() && iso > this.max());
  }

  protected toggle(): void {
    if (this.open()) {
      this.close();
      return;
    }
    this.view.set(fromIsoDate(this.value() || this.min()) ?? new Date());
    this.place();
    this.open.set(true);
    this.panel().nativeElement.showPopover?.();
  }

  protected move(months: number): void {
    this.view.update((v) => new Date(v.getFullYear(), v.getMonth() + months, 1));
  }

  protected select(iso: string): void {
    this.value.set(iso);
    this.close();
    this.trigger().nativeElement.focus();
  }

  private close(): void {
    if (!this.open()) return;
    this.open.set(false);
    this.panel().nativeElement.hidePopover?.();
  }

  private place(): void {
    const rect = this.trigger().nativeElement.getBoundingClientRect();
    const fitsBelow = window.innerHeight - rect.bottom >= PANEL_HEIGHT || rect.top < PANEL_HEIGHT;
    this.position.set({
      top: fitsBelow ? rect.bottom + 6 : rect.top - PANEL_HEIGHT - 6,
      left: Math.max(8, Math.min(rect.left, window.innerWidth - PANEL_WIDTH - 8)),
    });
  }

  @HostListener('document:click', ['$event.target'])
  protected onOutsideClick(target: EventTarget | null): void {
    // Un día recién elegido ya no está en el DOM: no cuenta como clic fuera.
    if (target instanceof Node && target.isConnected && !this.host.nativeElement.contains(target)) this.close();
  }

  @HostListener('window:resize')
  @HostListener('window:wheel', ['$event.target'])
  protected onViewportChange(target?: EventTarget | null): void {
    if (!(target instanceof Node) || !this.host.nativeElement.contains(target)) this.close();
  }

  @HostListener('keydown.escape', ['$event'])
  protected onEscape(event: Event): void {
    if (!this.open()) return;
    // Que el Escape cierre el calendario y no también el modal que lo contiene.
    event.stopPropagation();
    this.close();
    this.trigger().nativeElement.focus();
  }
}
