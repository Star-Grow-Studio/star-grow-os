import { DOCUMENT } from '@angular/common';
import { Directive, ElementRef, OnDestroy, inject, input } from '@angular/core';

/** Separación entre el ancla y el panel (px). */
const OFFSET = 8;
/** Margen mínimo con el borde de la ventana (px). */
const VIEWPORT_MARGIN = 8;

/** Clase del panel flotante (estilos globales en `src/styles/_tooltip.scss`). */
const TOOLTIP_CLASS = 'sg-tooltip';

/**
 * Ayuda flotante para controles sin texto visible (el rail del sidebar).
 *
 * El panel se monta directamente en `document.body` y se posiciona con
 * `position: fixed`. Es una decisión estructural, no un atajo:
 *
 * - El sidebar es un contenedor con scroll; cualquier tooltip pintado dentro de
 *   él se recortaría o —peor— generaría desbordamiento horizontal y una barra de
 *   scroll en el propio rail. Al vivir fuera, no afecta a su layout.
 * - Al no depender de elementos intermedios, se pinta por encima de cualquier
 *   capa (`--z-tooltip`) y aparece siempre junto al control.
 *
 * Es una ayuda **visual**: el nombre accesible del control lo aporta su propio
 * `aria-label`, por eso el panel se marca `aria-hidden`.
 */
@Directive({
  selector: '[sgTooltip]',
  host: {
    '(mouseenter)': 'show()',
    '(mouseleave)': 'hide()',
    '(focusin)': 'show()',
    '(focusout)': 'hide()',
    '(keydown.escape)': 'hide()',
  },
})
export class TooltipDirective implements OnDestroy {
  /** Texto de la ayuda. Sin texto (o vacío) no se muestra nada. */
  readonly sgTooltip = input<string | undefined>();

  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private tooltip: HTMLElement | null = null;

  /** El ancla se mueve al hacer scroll: el panel se oculta para no mentir. */
  private readonly hideOnScroll = (): void => this.hide();

  ngOnDestroy(): void {
    this.hide();
  }

  protected show(): void {
    const text = this.sgTooltip();

    if (!text || this.tooltip) {
      return;
    }

    const view = this.document.defaultView;
    const anchor = this.host.nativeElement.getBoundingClientRect();
    const tooltip = this.document.createElement('div');

    tooltip.className = TOOLTIP_CLASS;
    tooltip.setAttribute('aria-hidden', 'true');
    tooltip.textContent = text;
    this.document.body.appendChild(tooltip);
    this.tooltip = tooltip;

    const { width, height } = tooltip.getBoundingClientRect();
    const viewportWidth = view?.innerWidth ?? 0;
    const viewportHeight = view?.innerHeight ?? 0;

    // Por defecto a la derecha del ancla; si no cabe, a la izquierda.
    const preferred = anchor.right + OFFSET;
    const left =
      preferred + width > viewportWidth - VIEWPORT_MARGIN
        ? anchor.left - width - OFFSET
        : preferred;
    const top = anchor.top + anchor.height / 2 - height / 2;

    tooltip.style.left = `${clamp(left, VIEWPORT_MARGIN, viewportWidth - width - VIEWPORT_MARGIN)}px`;
    tooltip.style.top = `${clamp(top, VIEWPORT_MARGIN, viewportHeight - height - VIEWPORT_MARGIN)}px`;

    view?.addEventListener('scroll', this.hideOnScroll, { capture: true, passive: true });
  }

  protected hide(): void {
    this.document.defaultView?.removeEventListener('scroll', this.hideOnScroll, { capture: true });
    this.tooltip?.remove();
    this.tooltip = null;
  }
}

/** Mantiene un valor dentro de un rango (con la ventana muy pequeña, el mínimo manda). */
function clamp(value: number, minimum: number, maximum: number): number {
  return Math.max(minimum, Math.min(value, Math.max(minimum, maximum)));
}
