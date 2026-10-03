let sequence = 0;

/**
 * Genera un identificador único y estable dentro de la sesión.
 *
 * Se usa para asociar etiquetas, ayudas y mensajes de error con su control
 * (`for`, `aria-describedby`), sin depender de APIs del navegador.
 */
export function createFieldId(prefix: string): string {
  sequence += 1;

  return `sg-${prefix}-${sequence}`;
}
