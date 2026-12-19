import type { AppError } from '@shared/models/app-error.model';

/**
 * Mensaje para mostrar junto a un formulario de proyecto.
 *
 * Los conflictos (código duplicado, límite del plan) traen en `technicalMessage` el
 * motivo exacto que redactó el backend para el usuario; el `userMessage` de un 409 es
 * genérico. Para el resto de errores se usa el mensaje normalizado.
 */
/**
 * Mensaje para un archivo rechazado (formato, tamaño, cuota, límite de fotos). El motivo
 * exacto lo redacta el backend y llega en `technicalMessage`; el `userMessage` de esos
 * errores (413, 415, 409) es genérico.
 */
export function projectFileErrorMessage(error: AppError): string {
  const detailed = error.kind === 'conflict' || error.kind === 'client' || error.kind === 'validation';
  return detailed && error.technicalMessage ? error.technicalMessage : error.userMessage;
}

export function projectErrorMessage(error: AppError): string {
  return error.kind === 'conflict' && error.technicalMessage
    ? error.technicalMessage
    : error.userMessage;
}
