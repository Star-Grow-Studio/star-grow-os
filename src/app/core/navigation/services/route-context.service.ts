import { Injectable, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, type ActivatedRouteSnapshot } from '@angular/router';
import { filter } from 'rxjs';

/**
 * Contexto de la vista activa, derivado del router.
 *
 * El layout lo usa para titular el navbar con el nombre de la página en la que
 * está el usuario. La URL es siempre la fuente de verdad: el título no se
 * mantiene a mano en ningún componente.
 */
@Injectable({ providedIn: 'root' })
export class RouteContextService {
  private readonly router = inject(Router);
  private readonly currentUrl = signal(this.router.url);

  /** URL activa, ya resuelta tras las redirecciones. */
  readonly url = this.currentUrl.asReadonly();

  /**
   * Título declarado por la ruta activa.
   *
   * Depende de la URL: el snapshot del router no es una signal, así que sin
   * esta lectura el título se quedaría en la primera página.
   */
  readonly title = computed(() => {
    this.currentUrl();

    return readTitleFor(this.router.routerState.snapshot.root);
  });

  constructor() {
    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => this.currentUrl.set(event.urlAfterRedirects));
  }
}

/**
 * Recorre la rama activa del árbol de rutas y devuelve el título más profundo.
 *
 * Un `title` vacío significa que la ruta no lo declara: el layout decide
 * entonces qué mostrar (marca, nombre del área…).
 */
function readTitleFor(root: ActivatedRouteSnapshot): string {
  let route: ActivatedRouteSnapshot | null = root;
  let title = '';

  while (route) {
    title = readTitle(route) ?? title;
    route = route.firstChild;
  }

  return title;
}

/** Título de una ruta: el resuelto por el router o el declarado en `data`. */
function readTitle(route: ActivatedRouteSnapshot): string | undefined {
  if (route.title) {
    return route.title;
  }

  const declared: unknown = route.data['title'];

  return typeof declared === 'string' ? declared : undefined;
}
