import type { NavItem } from '@shared/models/navigation.model';

/** Normaliza una URL para compararla: sin query ni fragmento. */
export function normalizeUrl(url: string): string {
  const [path = ''] = url.split(/[?#]/);
  const trimmed = path.replace(/\/+$/, '');

  return trimmed.length > 0 ? trimmed : '/';
}

/**
 * `true` si la URL activa corresponde al ítem.
 *
 * El estado activo se deriva siempre de la URL (fuente de verdad del router),
 * nunca de un estado propio de la interfaz. Un ítem con hijos se considera
 * activo cuando lo está cualquiera de ellos, de modo que la sección contenedora
 * también queda resaltada.
 */
export function isNavItemActive(item: NavItem, url: string): boolean {
  const current = normalizeUrl(url);

  if (matchesRoute(item, current)) {
    return true;
  }

  return (item.children ?? []).some((child) => isNavItemActive(child, current));
}

/** `true` si la URL activa es la del ítem (o una vista hija suya). */
function matchesRoute(item: NavItem, current: string): boolean {
  const target = normalizeUrl(item.route);

  if (item.exact) {
    return current === target;
  }

  return current === target || current.startsWith(`${target}/`);
}

/** Aplana un árbol de navegación en profundidad (el padre antes que sus hijos). */
export function flattenNavItems(
  items: readonly NavItem[],
): readonly NavItem[] {
  return items.flatMap((item) => [item, ...flattenNavItems(item.children ?? [])]);
}

/** Busca un ítem por identificador en todo el árbol; `null` si no existe. */
export function findNavItem(items: readonly NavItem[], id: string): NavItem | null {
  for (const item of items) {
    if (item.id === id) {
      return item;
    }

    const found = findNavItem(item.children ?? [], id);

    if (found) {
      return found;
    }
  }

  return null;
}
