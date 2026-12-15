import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  ElementRef,
  Injector,
  afterNextRender,
  contentChild,
  effect,
  inject,
  input,
  model,
  viewChild,
} from '@angular/core';

import { floatPanel } from '@shared/utils/floating.util';
import { createFieldId } from '@shared/utils/id.util';

/** Marca el elemento proyectado que abre y cierra el menú. */
@Directive({ selector: '[sgDropdownTrigger]' })
export class DropdownTriggerDirective {}

/** Posición del primer foco al abrir el menú con el teclado. */
type FocusTarget = 'first' | 'last';

/**
 * Menú desplegable accesible.
 *
 * El consumidor proyecta su propio disparador (`sgDropdownTrigger`) y el
 * contenido del panel (`sgDropdownPanel`), de modo que el mismo componente
 * sirve para el menú de usuario y para el de notificaciones.
 *
 * Comportamiento:
 * - Cierra al pulsar fuera, al elegir una opción y con `Escape` (devolviendo el
 *   foco al disparador). Una opción con `data-keep-open` mantiene el panel.
 * - Navegación con `↑`/`↓` entre los elementos `role="menuitem"`.
 * - `aria-haspopup` / `aria-expanded` / `aria-controls` se aplican al disparador.
 */
@Component({
  selector: 'sg-dropdown',
  template: `
    <div class="dropdown" [class.dropdown--open]="open()">
      <div #triggerHost class="dropdown__trigger" (click)="toggle()">
        <ng-content select="[sgDropdownTrigger]" />
      </div>

      @if (open()) {
        <div
          #panel
          class="dropdown__panel"
          role="menu"
          [id]="panelId"
          [attr.aria-label]="panelLabel()"
          (click)="handlePanelClick($event)"
        >
          <ng-content select="[sgDropdownPanel]" />
        </div>
      }
    </div>
  `,
  styleUrl: './dropdown.component.scss',
  host: {
    class: 'sg-dropdown',
    '(keydown)': 'handleKeydown($event)',
    '(document:click)': 'handleDocumentClick($event)',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DropdownComponent {
  private readonly injector = inject(Injector);
  private readonly hostRef = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly triggerRef = contentChild(DropdownTriggerDirective, { read: ElementRef });
  private readonly panelRef = viewChild<ElementRef<HTMLElement>>('panel');

  protected readonly panelId = createFieldId('dropdown');

  /** Estado del panel; admite enlace bidireccional si el consumidor lo necesita. */
  readonly open = model(false);
  readonly panelLabel = input<string | undefined>();

  constructor() {
    effect((onCleanup) => {
      const panel = this.panelRef()?.nativeElement;
      const trigger = this.triggerRef()?.nativeElement;
      if (panel && trigger) onCleanup(floatPanel(trigger, panel, { align: 'end' }));
    });

    // Los atributos ARIA dependen del estado, así que se aplican al elemento
    // proyectado (que pertenece al consumidor) desde aquí.
    effect(() => {
      const element = this.triggerControl();

      if (!element) {
        return;
      }

      element.setAttribute('aria-haspopup', 'menu');
      element.setAttribute('aria-expanded', String(this.open()));

      if (this.open()) {
        element.setAttribute('aria-controls', this.panelId);
      } else {
        element.removeAttribute('aria-controls');
      }
    });
  }

  protected toggle(): void {
    this.open.update((isOpen) => !isOpen);
  }

  protected handlePanelClick(event: MouseEvent): void {
    const target = event.target;

    if (!(target instanceof Element) || target.closest('[data-keep-open]')) {
      return;
    }

    // Elegir una opción cierra el menú: el usuario ya tomó una decisión.
    this.open.set(false);
  }

  protected handleDocumentClick(event: MouseEvent): void {
    const target = event.target;

    if (!this.open() || !(target instanceof Node)) {
      return;
    }

    if (this.hostRef.nativeElement.contains(target)) {
      return;
    }

    this.open.set(false);
  }

  protected handleKeydown(event: KeyboardEvent): void {
    switch (event.key) {
      case 'Escape':
        if (this.open()) {
          event.preventDefault();
          this.closeAndRestoreFocus();
        }

        return;
      case 'ArrowDown':
        event.preventDefault();
        this.moveFocus(1);

        return;
      case 'ArrowUp':
        event.preventDefault();
        this.moveFocus(-1);

        return;
      case 'Tab':
        this.open.set(false);

        return;
      default:
        return;
    }
  }

  private triggerControl(): HTMLElement | undefined {
    const host: HTMLElement | undefined = this.triggerRef()?.nativeElement;
    return host?.querySelector('button') ?? host;
  }

  private closeAndRestoreFocus(): void {
    this.open.set(false);

    this.triggerControl()?.focus();
  }

  private moveFocus(direction: 1 | -1): void {
    if (!this.open()) {
      this.open.set(true);
      this.focusItem(direction === 1 ? 'first' : 'last');

      return;
    }

    const items = this.menuItems();

    if (items.length === 0) {
      return;
    }

    const current = items.findIndex((item) => item === document.activeElement);
    const next =
      current === -1
        ? direction === 1
          ? 0
          : items.length - 1
        : (current + direction + items.length) % items.length;

    items[next]?.focus();
  }

  /** El panel se pinta en el mismo ciclo que la apertura: el foco espera al render. */
  private focusItem(target: FocusTarget): void {
    afterNextRender(
      () => {
        const items = this.menuItems();
        const element = target === 'first' ? items[0] : items[items.length - 1];

        element?.focus();
      },
      { injector: this.injector },
    );
  }

  private menuItems(): readonly HTMLElement[] {
    const panel: HTMLElement | undefined = this.panelRef()?.nativeElement;

    if (!panel) {
      return [];
    }

    return [...panel.querySelectorAll<HTMLElement>('[role="menuitem"]')];
  }
}
