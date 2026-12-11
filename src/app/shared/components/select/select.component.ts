import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  computed,
  forwardRef,
  inject,
  input,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NG_VALUE_ACCESSOR, type ControlValueAccessor } from '@angular/forms';

import { IconComponent } from '../icon/icon.component';
import { createFieldId } from '../../utils/id.util';
import { SelectCoordinatorService, type ClosableSelect } from './select-coordinator.service';

/** Opción de un campo de selección / directorio. */
export interface SelectOption {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
}

export type SelectOptionInput = SelectOption | string;

function normalizeSearchString(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Componente UI Directorio / Select
 *
 * Estandariza los selectores de la aplicación con un diseño moderno,
 * soporte de ControlValueAccessor (formularios reactivos / template-driven),
 * navegación accesible con teclado, buscador dinámico integrado automáticamente
 * (>= 10 opciones), coordinación global para que solo un dropdown esté abierto
 * y posicionamiento inteligente con cálculo de colisiones horizontales y verticales.
 */
@Component({
  selector: 'sg-select',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  templateUrl: './select.component.html',
  styleUrl: './select.component.scss',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => SelectComponent),
      multi: true,
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SelectComponent implements ControlValueAccessor, OnDestroy, ClosableSelect {
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly coordinator = inject(SelectCoordinatorService);

  readonly label = input<string | undefined>();
  readonly options = input.required<readonly SelectOptionInput[]>();
  readonly placeholder = input<string>('Seleccionar opción');
  readonly hint = input<string | undefined>();
  readonly error = input<string | undefined>();
  readonly required = input<boolean>(false);
  readonly disabled = input<boolean>(false);
  readonly size = input<'sm' | 'md'>('md');
  readonly fullWidth = input<boolean>(true);
  readonly align = input<'auto' | 'left' | 'right'>('auto');

  /** Two-way binding del valor actual */
  readonly value = model<string>('');

  /** Emisiones de cambio */
  readonly valueChange = output<string>();
  readonly selectionChange = output<SelectOption>();
  readonly opened = output<boolean>();

  protected readonly controlId = createFieldId('select');
  protected readonly listboxId = `${this.controlId}-listbox`;
  protected readonly hintId = `${this.controlId}-hint`;
  protected readonly errorId = `${this.controlId}-error`;

  protected readonly isOpen = signal(false);
  protected readonly searchTerm = signal('');
  protected readonly highlightedIndex = signal<number>(-1);
  protected readonly isCvaDisabled = signal(false);

  /** Posicionamiento dinámico calculado contra el viewport */
  protected readonly placementX = signal<'left' | 'right'>('left');
  protected readonly placementY = signal<'bottom' | 'top'>('bottom');
  protected readonly maxListHeight = signal<number>(220);

  private readonly searchInputRef = viewChild<ElementRef<HTMLInputElement>>('searchInputRef');
  private readonly optionsListRef = viewChild<ElementRef<HTMLUListElement>>('optionsListRef');

  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  /** Opciones normalizadas a formato SelectOption */
  protected readonly normalizedOptions = computed<readonly SelectOption[]>(() => {
    return this.options().map((opt) => {
      if (typeof opt === 'string') {
        return { value: opt, label: opt };
      }
      return opt;
    });
  });

  /** Regla de visualización del buscador: sólo si hay 10 o más opciones */
  protected readonly hasSearch = computed<boolean>(() => {
    return this.normalizedOptions().length >= 10;
  });

  /** Opciones filtradas por el término de búsqueda */
  protected readonly filteredOptions = computed<readonly SelectOption[]>(() => {
    const opts = this.normalizedOptions();
    const term = normalizeSearchString(this.searchTerm().trim());

    if (!this.hasSearch() || !term) {
      return opts;
    }

    return opts.filter((option) => normalizeSearchString(option.label).includes(term));
  });

  /** Opción actualmente seleccionada */
  protected readonly selectedOption = computed<SelectOption | undefined>(() => {
    const val = this.value();
    return this.normalizedOptions().find((opt) => opt.value === val);
  });

  /** Etiqueta a mostrar en el trigger */
  protected readonly displayedLabel = computed<string>(() => {
    const found = this.selectedOption();
    if (found) {
      return found.label;
    }
    return this.placeholder();
  });

  protected readonly isPlaceholder = computed<boolean>(() => {
    return !this.selectedOption();
  });

  protected readonly effectiveDisabled = computed<boolean>(() => {
    return this.disabled() || this.isCvaDisabled();
  });

  protected readonly showError = computed<boolean>(() => {
    return (this.error() ?? '').length > 0;
  });

  protected readonly describedBy = computed<string | null>(() => {
    const ids: string[] = [];
    if (this.showError()) {
      ids.push(this.errorId);
    } else if ((this.hint() ?? '').length > 0) {
      ids.push(this.hintId);
    }
    return ids.length > 0 ? ids.join(' ') : null;
  });

  ngOnDestroy(): void {
    this.coordinator.registerClose(this);
  }

  // --- ControlValueAccessor ---

  writeValue(val: string | null): void {
    const sanitized = val ?? '';
    this.value.set(sanitized);
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.isCvaDisabled.set(isDisabled);
  }

  // --- Manejo del Dropdown con Posicionamiento Dinámico ---

  protected toggleOpen(event?: MouseEvent): void {
    if (this.effectiveDisabled()) return;

    if (this.isOpen()) {
      this.close();
      return;
    }

    // Calculamos el espacio disponible antes de mostrar
    this.calculatePlacement();

    // Notificamos al coordinador para cerrar cualquier otro select abierto
    this.coordinator.registerOpen(this);
    this.isOpen.set(true);
    this.opened.emit(true);

    this.searchTerm.set('');
    const currentVal = this.value();
    const currentIdx = this.filteredOptions().findIndex((o) => o.value === currentVal);
    this.highlightedIndex.set(currentIdx >= 0 ? currentIdx : 0);

    if (this.hasSearch()) {
      setTimeout(() => {
        this.searchInputRef()?.nativeElement?.focus();
      }, 50);
    }
  }

  close(): void {
    if (this.isOpen()) {
      this.isOpen.set(false);
      this.coordinator.registerClose(this);
      this.searchTerm.set('');
      this.highlightedIndex.set(-1);
      this.opened.emit(false);
      this.onTouched();
    }
  }

  protected selectOption(option: SelectOption, event?: MouseEvent): void {
    if (option.disabled || this.effectiveDisabled()) return;

    if (event) {
      event.stopPropagation();
      event.preventDefault();
    }

    this.value.set(option.value);
    this.onChange(option.value);
    this.valueChange.emit(option.value);
    this.selectionChange.emit(option);

    this.close();
  }

  protected onSearchInput(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    this.searchTerm.set(inputEl.value);
    this.highlightedIndex.set(0);
  }

  protected clearSearch(event: MouseEvent): void {
    event.stopPropagation();
    event.preventDefault();
    this.searchTerm.set('');
    this.highlightedIndex.set(0);
    this.searchInputRef()?.nativeElement?.focus();
  }

  /**
   * Calcula el espacio disponible en el viewport y contenedor scrollable
   * para posicionar el dropdown de forma estable y contenida (evita desbordes y scrolls no deseados).
   */
  private calculatePlacement(): void {
    const hostEl = this.elementRef.nativeElement;
    const triggerEl = hostEl.querySelector('.sg-select-trigger') as HTMLElement | null;
    if (!triggerEl) return;

    const rect = triggerEl.getBoundingClientRect();
    const viewportWidth = window.innerWidth || document.documentElement.clientWidth;
    const viewportHeight = window.innerHeight || document.documentElement.clientHeight;

    // Detectar si el componente está dentro de un contenedor con scroll (ej. modal-body)
    let containerBottom = viewportHeight;
    let containerTop = 0;
    const scrollParent = this.getScrollableParent(hostEl);
    if (scrollParent && scrollParent !== document.body && scrollParent !== document.documentElement) {
      const parentRect = scrollParent.getBoundingClientRect();
      containerBottom = Math.min(viewportHeight, parentRect.bottom);
      containerTop = Math.max(0, parentRect.top);
    }

    const spaceBelow = Math.max(0, containerBottom - rect.bottom - 12);
    const spaceAbove = Math.max(0, rect.top - containerTop - 12);

    // Decisión vertical: si abajo queda menos de 200px y arriba hay más espacio, desplegar hacia arriba
    if (spaceBelow < 200 && spaceAbove > spaceBelow) {
      this.placementY.set('top');
      this.maxListHeight.set(Math.max(120, Math.min(spaceAbove - 16, 220)));
    } else {
      this.placementY.set('bottom');
      this.maxListHeight.set(Math.max(120, Math.min(spaceBelow - 16, 220)));
    }

    // Decisión horizontal: si fullWidth está activo, hereda el 100% de ancho del campo
    const configuredAlign = this.align();
    if (configuredAlign === 'right') {
      this.placementX.set('right');
    } else if (configuredAlign === 'left') {
      this.placementX.set('left');
    } else {
      // align === 'auto'
      if (this.fullWidth()) {
        this.placementX.set('left');
      } else {
        const estimatedWidth = 270;
        const spaceRight = viewportWidth - rect.left - 16;
        const spaceLeft = rect.right - 16;

        if (spaceRight < estimatedWidth && spaceLeft >= estimatedWidth) {
          this.placementX.set('right');
        } else {
          this.placementX.set('left');
        }
      }
    }
  }

  private getScrollableParent(node: HTMLElement | null): HTMLElement | null {
    if (!node) return null;
    let parent = node.parentElement;
    while (parent && parent !== document.body) {
      const style = window.getComputedStyle(parent);
      if (style.overflowY === 'auto' || style.overflowY === 'scroll') {
        return parent;
      }
      parent = parent.parentElement;
    }
    return null;
  }

  // --- Navegación accesible con teclado ---

  @HostListener('keydown', ['$event'])
  protected handleKeyDown(event: KeyboardEvent): void {
    if (this.effectiveDisabled()) return;

    if (!this.isOpen()) {
      if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(event.key)) {
        event.preventDefault();
        this.toggleOpen();
      }
      return;
    }

    const options = this.filteredOptions();

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        if (options.length > 0) {
          this.highlightedIndex.update((curr) => (curr + 1) % options.length);
          this.scrollToHighlighted();
        }
        break;

      case 'ArrowUp':
        event.preventDefault();
        if (options.length > 0) {
          this.highlightedIndex.update((curr) => (curr - 1 + options.length) % options.length);
          this.scrollToHighlighted();
        }
        break;

      case 'Enter':
        event.preventDefault();
        const activeIdx = this.highlightedIndex();
        if (activeIdx >= 0 && activeIdx < options.length) {
          this.selectOption(options[activeIdx]);
        }
        break;

      case 'Escape':
        event.preventDefault();
        this.close();
        break;

      case 'Tab':
        this.close();
        break;
    }
  }

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    if (!this.isOpen()) return;
    const target = event.target as Node;
    if (this.elementRef?.nativeElement && !this.elementRef.nativeElement.contains(target)) {
      this.close();
    }
  }

  @HostListener('window:resize')
  protected onWindowResize(): void {
    if (this.isOpen()) {
      this.calculatePlacement();
    }
  }

  private scrollToHighlighted(): void {
    const listEl = this.optionsListRef()?.nativeElement;
    const activeIdx = this.highlightedIndex();
    if (!listEl || activeIdx < 0) return;

    const items = listEl.querySelectorAll<HTMLLIElement>('.sg-select__option');
    const targetItem = items[activeIdx];
    if (targetItem) {
      targetItem.scrollIntoView({ block: 'nearest' });
    }
  }
}
