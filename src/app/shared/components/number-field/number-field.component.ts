import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

import { IconComponent } from '@shared/components/icon/icon.component';

/**
 * Campo de número entero del design system, con botones de − y +; sustituye a
 * `<input type="number">`. `null` solo se emite si `nullable`.
 */
@Component({
  selector: 'sg-number-field',
  imports: [IconComponent],
  template: `
    <button type="button" class="number-field__step" aria-label="Disminuir" [disabled]="atMin()" (click)="nudge(-1)">
      <sg-icon name="minus" [size]="16" />
    </button>
    <input
      #field
      type="text"
      inputmode="numeric"
      class="number-field__input"
      [id]="inputId()"
      [attr.aria-label]="ariaLabel()"
      [value]="value() ?? ''"
      (input)="type(field.value)"
      (blur)="commit(field)"
      (keydown.arrowUp)="$event.preventDefault(); nudge(1)"
      (keydown.arrowDown)="$event.preventDefault(); nudge(-1)"
    />
    <button type="button" class="number-field__step" aria-label="Aumentar" [disabled]="atMax()" (click)="nudge(1)">
      <sg-icon name="plus" [size]="16" />
    </button>
  `,
  styleUrl: './number-field.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NumberFieldComponent {
  readonly value = model<number | null>(null);
  readonly min = input<number>(0);
  readonly max = input<number>(Number.MAX_SAFE_INTEGER);
  readonly step = input<number>(1);
  readonly nullable = input(false);
  readonly inputId = input<string | undefined>();
  readonly ariaLabel = input<string | undefined>();

  protected atMin(): boolean {
    return (this.value() ?? this.min()) <= this.min();
  }

  protected atMax(): boolean {
    return (this.value() ?? this.min()) >= this.max();
  }

  protected nudge(direction: 1 | -1): void {
    const current = this.value();
    this.value.set(this.clamp(current === null ? this.min() : current + direction * this.step()));
  }

  /** Mientras se escribe no se corrige nada: «15» empieza siendo «1». */
  protected type(text: string): void {
    const digits = text.trim();
    if (/^\d+$/.test(digits)) this.value.set(Number(digits));
    else if (!digits && this.nullable()) this.value.set(null);
  }

  protected commit(field: HTMLInputElement): void {
    const current = this.value();
    if (current !== null) this.value.set(this.clamp(current));
    field.value = String(this.value() ?? '');
  }

  private clamp(n: number): number {
    return Math.min(this.max(), Math.max(this.min(), n));
  }
}
