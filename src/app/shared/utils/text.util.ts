/** Número máximo de iniciales que se muestran en un monograma. */
const DEFAULT_INITIALS_LIMIT = 2;

/**
 * Iniciales de un nombre para representarlo sin logotipo ni fotografía.
 *
 * Devuelve como máximo `limit` letras; si el nombre está vacío devuelve `?`,
 * de modo que la interfaz nunca queda en blanco.
 */
export function initialsFrom(name: string, limit = DEFAULT_INITIALS_LIMIT): string {
  const words = name
    .split(/\s+/)
    .filter((word) => word.length > 0)
    .slice(0, limit);

  if (words.length === 0) {
    return '?';
  }

  return words.map((word) => word.charAt(0).toUpperCase()).join('');
}
