import type { Route, Routes } from '@angular/router';

import { PagePlaceholderComponent } from '@shared/components/page-placeholder/page-placeholder.component';

/** Descripción de un módulo cuya vista aún no se ha desarrollado. */
export interface PlaceholderModule {
  /**
   * Segmento de ruta del módulo. Se omite (`''`) cuando la feature ya se monta
   * bajo su propio path en la tabla de rutas padre.
   */
  readonly path?: string;
  /** Título mostrado en la vista y en el documento. */
  readonly title: string;
  /** Explicación de lo que hará el módulo cuando se implemente. */
  readonly description: string;
}

/**
 * Genera la ruta de un módulo pendiente de desarrollo.
 *
 * Evita duplicar vistas marcador: cada feature declara su módulo y el
 * componente compartido se encarga de la presentación. Cuando el módulo se
 * implemente, sólo se reemplaza el contenido de su `routes.ts`.
 */
export function createPlaceholderRoute(module: PlaceholderModule): Route {
  return {
    path: module.path ?? '',
    component: PagePlaceholderComponent,
    title: module.title,
    data: { title: module.title, description: module.description },
  };
}

/** Igual que `createPlaceholderRoute` pero envuelto en un array de rutas. */
export function createPlaceholderRoutes(module: PlaceholderModule): Routes {
  return [createPlaceholderRoute(module)];
}

