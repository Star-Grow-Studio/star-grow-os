import { Directive, ElementRef, OnDestroy, inject } from '@angular/core';

/** Marca del bloque pendiente de entrar (estilos en `src/styles/_motion.scss`). */
export const REVEAL_CLASS = 'sg-reveal';

/** Marca del bloque ya visible: dispara la animación de entrada una sola vez. */
export const REVEAL_VISIBLE_CLASS = 'sg-reveal--in';

/**
 * Entrada progresiva de un bloque cuando aparece por primera vez en el viewport.
 *
 * Añade `sg-reveal` al anfitrión —el bloque arranca oculto— y, en cuanto es
 * visible (o al cargar la página, si ya lo está), `sg-reveal--in`, que anima la
 * entrada. La animación se ejecuta **una sola vez**: no es un efecto permanente.
 *
 * El escalonado entre bloques hermanos se controla con la variable
 * `--sg-reveal-delay` desde los estilos del contenedor.
 *
 * Si el navegador no soporta `IntersectionObserver` el bloque se muestra de
 * inmediato: el contenido nunca depende de que algo ocurra para aparecer. Con
 * `prefers-reduced-motion` los estilos lo muestran sin animar.
 *
 * Uso: `<sg-card sgReveal>` o `hostDirectives: [RevealDirective]`.
 */
@Directive({ selector: '[sgReveal]' })
export class RevealDirective implements OnDestroy {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private observer: IntersectionObserver | null = null;

  constructor() {
    const element = this.host.nativeElement;

    element.classList.add(REVEAL_CLASS);

    if (typeof IntersectionObserver === 'undefined') {
      this.reveal();

      return;
    }

    // Un 15 % visible basta: el bloque ya se percibe cuando empieza a animarse.
    this.observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          this.reveal();
        }
      },
      { threshold: 0.15 },
    );
    this.observer.observe(element);
  }

  ngOnDestroy(): void {
    this.stopObserving();
  }

  private reveal(): void {
    this.host.nativeElement.classList.add(REVEAL_VISIBLE_CLASS);
    this.stopObserving();
  }

  private stopObserving(): void {
    this.observer?.disconnect();
    this.observer = null;
  }
}
