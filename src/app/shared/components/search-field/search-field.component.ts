import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { IconComponent } from '@shared/components/icon/icon.component';

/**
 * Campo de búsqueda compacto del navbar.
 *
 * Es el mismo control en todas las páginas: recibe el valor y comunica cambios
 * y envíos, de modo que cada layout decide qué hace con la consulta. Incluye el
 * botón de limpiar sólo cuando hay texto.
 */
@Component({
  selector: 'sg-search-field',
  imports: [IconComponent],
  template: `
    <div class="search-field">
      <sg-icon class="search-field__icon" name="search" [size]="16" />

      <input
        class="search-field__input"
        type="search"
        [value]="value()"
        [attr.placeholder]="placeholder()"
        [attr.aria-label]="ariaLabel()"
        (input)="handleInput($event)"
        (keydown.enter)="submitted.emit(value())"
      />

      @if (value().length > 0) {
        <button
          type="button"
          class="search-field__clear"
          aria-label="Limpiar búsqueda"
          (click)="clear()"
        >
          <sg-icon name="x" [size]="14" />
        </button>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }

    .search-field {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      min-height: var(--control-height-sm);
      padding-inline: var(--space-3);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-full);
      background-color: var(--color-surface-sunken);
      transition:
        border-color var(--transition-fast),
        background-color var(--transition-fast),
        box-shadow var(--transition-fast);
    }

    .search-field:focus-within {
      border-color: var(--color-primary);
      background-color: var(--color-surface);
      box-shadow: var(--shadow-focus);
    }

    .search-field__icon {
      flex: 0 0 auto;
      color: var(--color-text-subtle);
    }

    .search-field__input {
      flex: 1 1 auto;
      min-width: 0;
      border: 0;
      background: none;
      color: var(--color-text);
      font-family: var(--font-family-base);
      font-size: var(--font-size-md);
      outline: none;

      &::placeholder {
        color: var(--color-text-subtle);
      }

      &::-webkit-search-cancel-button {
        display: none;
      }
    }

    .search-field__clear {
      display: inline-flex;
      flex: 0 0 auto;
      align-items: center;
      justify-content: center;
      width: 1.5rem;
      height: 1.5rem;
      border-radius: var(--radius-full);
      color: var(--color-text-muted);
      cursor: pointer;

      &:hover {
        background-color: var(--color-surface-muted);
        color: var(--color-text-strong);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchFieldComponent {
  readonly value = input('');
  readonly placeholder = input('Buscar…');
  readonly ariaLabel = input('Buscar');

  readonly valueChange = output<string>();
  /** Se emite al pulsar `Enter` con el valor actual. */
  readonly submitted = output<string>();

  protected handleInput(event: Event): void {
    const target = event.target;

    if (!(target instanceof HTMLInputElement)) {
      return;
    }

    this.valueChange.emit(target.value);
  }

  protected clear(): void {
    this.valueChange.emit('');
  }
}
