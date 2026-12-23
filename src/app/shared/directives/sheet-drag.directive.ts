import { Directive, ElementRef, inject, input, output } from '@angular/core';

/** Fracción de la altura que hay que arrastrar para cerrar. */
const DISMISS_RATIO = 0.3;
/** Velocidad (px/ms) a partir de la cual un gesto rápido cierra aunque sea corto. */
const DISMISS_VELOCITY = 0.5;
/** Movimiento mínimo antes de considerar que el gesto es un arrastre y no un toque. */
const DRAG_SLOP = 4;
const SNAP_BACK_MS = 250;
const DISMISS_MS = 200;

/**
 * Hoja inferior (o modal en formato hoja) que se cierra deslizándola hacia
 * abajo, como en iOS.
 *
 * El arrastre empieza en los elementos marcados con `data-sheet-handle` (la
 * barrita y la cabecera) y solo cuando el panel está en formato hoja. La
 * hoja sigue al dedo y al soltar se cierra si se arrastró lo suficiente o con
 * un gesto rápido; si no, vuelve a su sitio. La propia directiva anima la
 * vuelta y la salida, así sirve igual para hojas con transición CSS que para
 * modales que solo animan su entrada.
 *
 * Uso: `<div sgSheetDrag [sheetBackdrop]="backdrop" (sheetDismiss)="close()">`
 * (`sheetBackdrop` es opcional: un fondo hermano cuya opacidad acompaña el gesto).
 */
@Directive({
  selector: '[sgSheetDrag]',
  standalone: true,
  host: {
    '(pointerdown)': 'onPointerDown($event)',
    '(pointermove)': 'onPointerMove($event)',
    '(pointerup)': 'onPointerUp($event)',
    '(pointercancel)': 'onPointerCancel()',
  },
})
export class SheetDragDirective {
  readonly sheetBackdrop = input<HTMLElement | null>(null);
  readonly sheetDismiss = output<void>();

  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private pointerId: number | null = null;
  private startY = 0;
  private lastY = 0;
  private lastTime = 0;
  private velocity = 0;
  private dragging = false;
  private settleTimer: ReturnType<typeof setTimeout> | null = null;

  protected onPointerDown(event: PointerEvent): void {
    if (event.button !== 0 || this.pointerId !== null) return;
    const target = event.target as HTMLElement;
    // Solo desde el asa, y nunca desde un control (la X sigue funcionando con un toque).
    if (!target.closest('[data-sheet-handle]') || target.closest('button, a, input, select, textarea')) {
      return;
    }
    if (!this.isBottomSheet()) return;

    this.clearSettle();
    this.pointerId = event.pointerId;
    this.startY = this.lastY = event.clientY;
    this.lastTime = event.timeStamp;
    this.velocity = 0;
    this.dragging = false;
  }

  protected onPointerMove(event: PointerEvent): void {
    if (event.pointerId !== this.pointerId) return;
    const delta = event.clientY - this.startY;

    if (!this.dragging) {
      if (Math.abs(delta) < DRAG_SLOP) return;
      this.dragging = true;
      // Captura para seguir el dedo aunque salga de la hoja; si el navegador ya
      // soltó el puntero (gesto cancelado) el arrastre sigue igual sin captura.
      try {
        this.el.setPointerCapture(event.pointerId);
      } catch {
        /* sin captura */
      }
      this.setStyles('none');
    }

    const elapsed = event.timeStamp - this.lastTime;
    if (elapsed > 0) this.velocity = (event.clientY - this.lastY) / elapsed;
    this.lastY = event.clientY;
    this.lastTime = event.timeStamp;

    // Hacia abajo sigue al dedo; hacia arriba ofrece resistencia, como iOS.
    const offset = delta > 0 ? delta : -Math.sqrt(-delta) * 2;
    const progress = Math.max(0, Math.min(1, delta / this.el.offsetHeight));
    this.setStyles('none', `translateY(${offset}px)`, String(1 - progress));
    event.preventDefault();
  }

  protected onPointerUp(event: PointerEvent): void {
    if (event.pointerId !== this.pointerId) return;
    const delta = event.clientY - this.startY;
    const wasDragging = this.dragging;
    this.releasePointer();
    if (!wasDragging) return;

    const dismiss =
      delta > 0 && (delta > this.el.offsetHeight * DISMISS_RATIO || this.velocity > DISMISS_VELOCITY);
    if (dismiss) {
      // Termina de bajar desde donde quedó el dedo y luego avisa para cerrar.
      this.setStyles(`transform ${DISMISS_MS}ms ease-in, opacity ${DISMISS_MS}ms ease-in`, 'translateY(100%)', '0');
      this.settle(DISMISS_MS, () => {
        this.sheetDismiss.emit();
        // Ya cerrada (o retirada del DOM): devuelve el control a las clases CSS.
        requestAnimationFrame(() => this.setStyles('', '', ''));
      });
    } else {
      this.snapBack();
    }
  }

  protected onPointerCancel(): void {
    const wasDragging = this.dragging;
    this.releasePointer();
    if (wasDragging) this.snapBack();
  }

  /**
   * Solo en formato hoja inferior: a todo lo ancho y pegada al borde de abajo.
   * En escritorio los mismos paneles son laterales o centrados y no se arrastran.
   */
  private isBottomSheet(): boolean {
    const rect = this.el.getBoundingClientRect();
    return rect.width >= window.innerWidth - 2 && Math.abs(rect.bottom - window.innerHeight) <= 2;
  }

  private snapBack(): void {
    const easing = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
    this.setStyles(`transform ${SNAP_BACK_MS}ms ${easing}, opacity ${SNAP_BACK_MS}ms ${easing}`, '', '');
    this.settle(SNAP_BACK_MS, () => this.setStyles('', '', ''));
  }

  private releasePointer(): void {
    if (this.pointerId !== null && this.el.hasPointerCapture(this.pointerId)) {
      this.el.releasePointerCapture(this.pointerId);
    }
    this.pointerId = null;
    this.dragging = false;
  }

  /** Estilos en línea de la hoja y su fondo; `undefined` deja el valor como está. */
  private setStyles(transition: string, transform?: string, backdropOpacity?: string): void {
    const backdrop = this.sheetBackdrop();
    this.el.style.transition = transition;
    if (transform !== undefined) this.el.style.transform = transform;
    if (backdrop) {
      backdrop.style.transition = transition;
      if (backdropOpacity !== undefined) backdrop.style.opacity = backdropOpacity;
    }
  }

  private settle(ms: number, done: () => void): void {
    this.clearSettle();
    this.settleTimer = setTimeout(() => {
      this.settleTimer = null;
      done();
    }, ms);
  }

  private clearSettle(): void {
    if (this.settleTimer !== null) clearTimeout(this.settleTimer);
    this.settleTimer = null;
  }
}
