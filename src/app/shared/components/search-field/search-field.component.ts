import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

import { IconComponent } from '@shared/components/icon/icon.component';
import type { IconName } from '@shared/components/icon/icon-registry';

/** Sugerencia navegable del buscador global del navbar. */
export interface QuickSearchSuggestion {
  readonly id: string;
  readonly label: string;
  readonly route: string;
  readonly queryParams?: Readonly<Record<string, string>>;
  readonly icon?: IconName;
  readonly group?: string;
  readonly action?: string;
}

function normalizeQuery(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Buscador rápido e intuitivo del navbar.
 *
 * Muestra sugerencias vivas de navegación (sin esperar a pulsar Enter),
 * soporta navegación con teclado (`↑`, `↓`, `Enter`, `Esc`) y acceso directo
 * con `Ctrl + K` / `⌘ K`.
 */
@Component({
  selector: 'sg-search-field',
  imports: [IconComponent],
  template: `
    <div class="search-field-root">
      <div class="search-field" [class.search-field--focused]="focused()">
        <sg-icon class="search-field__icon" name="search" [size]="15" />

        <input
          #searchInput
          class="search-field__input"
          type="search"
          role="combobox"
          autocomplete="off"
          [value]="value()"
          [attr.placeholder]="placeholder()"
          [attr.aria-label]="ariaLabel()"
          [attr.aria-expanded]="showDropdown()"
          aria-autocomplete="list"
          (focus)="handleFocus()"
          (input)="handleInput($event)"
          (keydown)="handleKeydown($event)"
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
        } @else if (shortcutHint() && !focused() && !showDismissButton()) {
          <kbd class="search-field__kbd" aria-hidden="true">{{ shortcutHint() }}</kbd>
        }

        @if (showDismissButton()) {
          <button
            type="button"
            class="search-field__dismiss"
            (click)="dismiss()"
          >
            Cerrar
          </button>
        }
      </div>

      @if (showDropdown()) {
        <div class="search-popover" role="listbox" [attr.aria-label]="ariaLabel()">
          <div class="search-popover__header">
            <span>{{ value().trim() ? 'Resultados' : 'Acceso rápido' }}</span>
            <span class="search-popover__hint">↑↓ navegar · ↵ ir</span>
          </div>

          @if (filteredSuggestions().length > 0) {
            <div class="search-popover__list">
              @for (item of filteredSuggestions(); track item.id; let idx = $index) {
                <button
                  type="button"
                  role="option"
                  class="search-popover__item"
                  [class.search-popover__item--active]="idx === highlightedIndex()"
                  [attr.aria-selected]="idx === highlightedIndex()"
                  (mouseenter)="highlightedIndex.set(idx)"
                  (mousedown)="selectSuggestion(item, $event)"
                >
                  <span class="search-popover__item-icon" aria-hidden="true">
                    <sg-icon [name]="item.icon ?? 'arrow-right'" [size]="15" />
                  </span>

                  <span class="search-popover__item-body">
                    <span class="search-popover__item-label">{{ item.label }}</span>
                    @if (item.group) {
                      <span class="search-popover__item-group">{{ item.group }}</span>
                    }
                  </span>

                  <sg-icon
                    class="search-popover__item-enter"
                    name="corner-down-right"
                    [size]="13"
                  />
                </button>
              }
            </div>
          } @else {
            <div class="search-popover__empty">
              <span>Sin coincidencias para «{{ value().trim() }}»</span>
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      position: relative;
      min-width: 0;
    }

    .search-field-root {
      position: relative;
      width: 100%;
    }

    .search-field {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      height: 2.375rem;
      padding-inline: 0.75rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-base);
      background-color: var(--color-surface-sunken);
      transition:
        border-color var(--transition-fast),
        background-color var(--transition-fast),
        box-shadow var(--transition-fast);

      &:hover {
        border-color: var(--color-border-strong);
      }
    }

    .search-field--focused {
      border-color: var(--color-primary);
      background-color: var(--color-surface);
      box-shadow: var(--shadow-focus);
    }

    .search-field__icon {
      flex: 0 0 auto;
      color: var(--color-text-subtle);
      transition: color var(--transition-fast);
    }

    .search-field--focused .search-field__icon {
      color: var(--color-primary);
    }

    .search-field__input {
      flex: 1 1 auto;
      min-width: 0;
      border: 0;
      background: none;
      color: var(--color-text-strong);
      font-family: var(--font-family-base);
      font-size: var(--font-size-sm);
      font-weight: 500;
      outline: none;

      &::placeholder {
        color: var(--color-text-subtle);
        font-weight: 400;
      }

      &::-webkit-search-cancel-button {
        display: none;
      }
    }

    .search-field__kbd {
      flex: 0 0 auto;
      padding: 2px 6px;
      border-radius: 5px;
      border: 1px solid var(--color-border);
      background-color: var(--color-surface);
      color: var(--color-text-subtle);
      font-family: var(--font-family-mono);
      font-size: 0.6875rem;
      font-weight: 600;
      line-height: 1.2;
      letter-spacing: 0.02em;
      user-select: none;
    }

    .search-field__clear {
      display: inline-flex;
      flex: 0 0 auto;
      align-items: center;
      justify-content: center;
      width: 1.5rem;
      height: 1.5rem;
      border: 0;
      background: transparent;
      border-radius: var(--radius-xs);
      color: var(--color-text-muted);
      cursor: pointer;

      &:hover {
        background-color: var(--color-surface-muted);
        color: var(--color-text-strong);
      }
    }

    .search-field__dismiss {
      flex: 0 0 auto;
      padding: 3px 8px;
      border: 1px solid var(--color-border-soft);
      border-radius: var(--radius-xs);
      background: var(--color-surface);
      color: var(--color-text-muted);
      font-family: inherit;
      font-size: 0.725rem;
      font-weight: 600;
      cursor: pointer;

      &:hover {
        color: var(--color-text-strong);
        background-color: var(--color-surface-muted);
      }
    }

    .search-popover {
      position: absolute;
      inset-block-start: calc(100% + 6px);
      inset-inline-start: 0;
      inset-inline-end: 0;
      z-index: var(--z-dropdown);
      border-radius: var(--radius-base);
      border: 1px solid var(--color-border);
      background-color: var(--color-surface-elevated);
      box-shadow: var(--shadow-lg);
      overflow: hidden;
      animation: sg-search-drop 140ms cubic-bezier(0.22, 1, 0.36, 1) both;
    }

    .search-popover__header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 7px 12px;
      border-bottom: 1px solid var(--color-border-soft);
      font-size: 0.6875rem;
      font-weight: 600;
      letter-spacing: 0.03em;
      text-transform: uppercase;
      color: var(--color-text-subtle);
    }

    .search-popover__hint {
      text-transform: none;
      letter-spacing: normal;
      font-weight: 500;
    }

    .search-popover__list {
      display: flex;
      flex-direction: column;
      padding: 6px;
      gap: 2px;
      max-height: 280px;
      overflow-y: auto;
    }

    .search-popover__item {
      display: flex;
      align-items: center;
      gap: 10px;
      width: 100%;
      padding: 8px 10px;
      border: 0;
      border-radius: var(--radius-sm);
      background: transparent;
      color: var(--color-text);
      font-family: inherit;
      text-align: start;
      cursor: pointer;
      transition: background-color 120ms ease, color 120ms ease;
    }

    .search-popover__item--active {
      background-color: var(--color-primary-soft);
      color: var(--color-primary);

      .search-popover__item-icon {
        background-color: var(--color-surface);
        color: var(--color-primary);
        border-color: color-mix(in srgb, var(--color-primary) 28%, transparent);
      }

      .search-popover__item-enter {
        opacity: 1;
      }
    }

    .search-popover__item-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 28px;
      flex-shrink: 0;
      border-radius: 7px;
      border: 1px solid var(--color-border-soft);
      background-color: var(--color-surface-sunken);
      color: var(--color-text-muted);
      transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;
    }

    .search-popover__item-body {
      display: flex;
      align-items: baseline;
      gap: 8px;
      flex: 1 1 auto;
      min-width: 0;
    }

    .search-popover__item-label {
      font-size: 0.8125rem;
      font-weight: 600;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .search-popover__item-group {
      font-size: 0.725rem;
      color: var(--color-text-subtle);
      white-space: nowrap;
    }

    .search-popover__item-enter {
      flex-shrink: 0;
      opacity: 0;
      color: currentcolor;
      transition: opacity 120ms ease;
    }

    .search-popover__empty {
      padding: 18px 14px;
      text-align: center;
      font-size: 0.8rem;
      color: var(--color-text-muted);
    }

    @keyframes sg-search-drop {
      from {
        opacity: 0;
        transform: translateY(-4px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchFieldComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  readonly value = input('');
  readonly placeholder = input('Ir a una sección…');
  readonly ariaLabel = input('Buscar sección');
  readonly suggestions = input<readonly QuickSearchSuggestion[]>([]);
  readonly shortcutHint = input<string | undefined>('Ctrl K');
  readonly enableGlobalShortcut = input(true);
  readonly showDismissButton = input(false);

  readonly valueChange = output<string>();
  /** Se emite al pulsar `Enter` sin sugerencia seleccionada. */
  readonly submitted = output<string>();
  /** Se emite al seleccionar una sección de las sugerencias. */
  readonly suggestionSelected = output<QuickSearchSuggestion>();
  /** Se emite al cerrar mediante Escape o botón de cierre móvil. */
  readonly dismissed = output<void>();

  protected readonly focused = signal(false);
  protected readonly highlightedIndex = signal(0);

  protected readonly filteredSuggestions = computed(() => {
    const list = this.suggestions();
    if (list.length === 0) {
      return [];
    }

    const q = normalizeQuery(this.value());
    if (!q) {
      return list.slice(0, 7);
    }

    return list
      .filter((item) => {
        const label = normalizeQuery(item.label);
        const group = item.group ? normalizeQuery(item.group) : '';
        return label.includes(q) || group.includes(q);
      })
      .slice(0, 7);
  });

  protected readonly showDropdown = computed(
    () => this.focused() && this.suggestions().length > 0,
  );

  /** Enfoca el campo programáticamente (usado desde atajos o vista móvil). */
  focusInput(): void {
    const el = this.searchInput()?.nativeElement;
    if (el) {
      el.focus();
      el.select();
    }
  }

  @HostListener('document:mousedown', ['$event'])
  protected handleOutsidePointer(event: MouseEvent): void {
    const target = event.target;
    if (target instanceof Node && !this.host.nativeElement.contains(target)) {
      this.focused.set(false);
    }
  }

  @HostListener('document:keydown', ['$event'])
  protected handleGlobalKey(event: KeyboardEvent): void {
    if (!this.enableGlobalShortcut()) {
      return;
    }

    const isCtrlK = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k';
    if (!isCtrlK) {
      return;
    }

    const el = this.searchInput()?.nativeElement;
    // Sólo enfocamos directamente si este buscador está visible en el viewport.
    if (el && el.offsetParent !== null) {
      event.preventDefault();
      this.focusInput();
    }
  }

  protected handleFocus(): void {
    this.focused.set(true);
    this.highlightedIndex.set(0);
  }

  protected handleInput(event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) {
      return;
    }

    this.valueChange.emit(target.value);
    this.highlightedIndex.set(0);
  }

  protected handleKeydown(event: KeyboardEvent): void {
    const results = this.filteredSuggestions();

    if (event.key === 'Escape') {
      this.dismiss();
      return;
    }

    if (event.key === 'ArrowDown' && results.length > 0) {
      event.preventDefault();
      this.highlightedIndex.update((i) => (i + 1) % results.length);
      return;
    }

    if (event.key === 'ArrowUp' && results.length > 0) {
      event.preventDefault();
      this.highlightedIndex.update((i) => (i - 1 + results.length) % results.length);
      return;
    }

    if (event.key === 'Enter') {
      if (results.length > 0 && this.showDropdown()) {
        event.preventDefault();
        const chosen = results[this.highlightedIndex()] ?? results[0];
        if (chosen) {
          this.chooseSuggestion(chosen);
        }
        return;
      }

      this.submitted.emit(this.value());
    }
  }

  protected selectSuggestion(item: QuickSearchSuggestion, event: MouseEvent): void {
    event.preventDefault();
    this.chooseSuggestion(item);
  }

  protected clear(): void {
    this.valueChange.emit('');
    this.highlightedIndex.set(0);
    this.searchInput()?.nativeElement.focus();
  }

  protected dismiss(): void {
    this.focused.set(false);
    this.searchInput()?.nativeElement.blur();
    this.dismissed.emit();
  }

  private chooseSuggestion(item: QuickSearchSuggestion): void {
    this.focused.set(false);
    this.searchInput()?.nativeElement.blur();
    this.suggestionSelected.emit(item);
  }
}
