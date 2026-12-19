/** Separación con el disparador y con los bordes de la ventana. */
const GAP = 6;
const MARGIN = 8;

export interface FloatingOptions {
  /** Borde del disparador con el que se alinea el panel. */
  readonly align?: 'start' | 'end';
  /** El panel mide al menos lo mismo que el disparador. */
  readonly matchWidth?: boolean;
}

/**
 * Muestra un panel pegado a su disparador en la capa superior del navegador, donde
 * ningún modal, tarjeta o tabla puede recortarlo. Se abre hacia arriba si abajo no
 * cabe y sigue al disparador al desplazar. Devuelve cómo dejar de seguirlo.
 */
export function floatPanel(trigger: Element, panel: HTMLElement, options: FloatingOptions = {}): () => void {
  panel.setAttribute('popover', 'manual');
  if (!panel.matches('[data-floating]')) {
    panel.setAttribute('data-floating', '');
    panel.showPopover?.();
  }

  const place = () => {
    // Primero sale del flujo: si no, puede mover al disparador antes de medirlo.
    const style = panel.style;
    style.position = 'fixed';
    style.margin = '0';
    style.right = 'auto';
    const rect = trigger.getBoundingClientRect();
    const { innerWidth, innerHeight } = window;
    if (options.matchWidth) style.minWidth = `${rect.width}px`;

    const up = innerHeight - rect.bottom < panel.offsetHeight + GAP + MARGIN && rect.top > innerHeight - rect.bottom;
    style.top = up ? 'auto' : `${rect.bottom + GAP}px`;
    style.bottom = up ? `${innerHeight - rect.top + GAP}px` : 'auto';

    const width = panel.offsetWidth;
    const left = options.align === 'end' ? rect.right - width : rect.left;
    style.left = `${Math.max(MARGIN, Math.min(left, innerWidth - width - MARGIN))}px`;
  };

  place();
  // Otra vez con el diseño ya asentado (barras de desplazamiento, fuentes).
  const frame = requestAnimationFrame(place);
  // En captura: también cuando lo que se desplaza es el cuerpo de un modal.
  window.addEventListener('scroll', place, true);
  window.addEventListener('resize', place);
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('scroll', place, true);
    window.removeEventListener('resize', place);
  };
}
