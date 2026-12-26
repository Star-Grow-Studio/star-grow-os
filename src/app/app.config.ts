import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideEnvironmentInitializer } from '@angular/core';
import {
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
  withViewTransitions,
  type ViewTransitionInfo,
} from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';

import {
  authInterceptor,
  errorInterceptor,
  tenantInterceptor,
} from '@core/http';
import { offlineInterceptor } from '@core/offline/offline.interceptor';
import { environment } from '@env/environment';

import { provideCore } from './core/core.providers';
import { loadDatePreferences } from './core/preferences/load-preferences';
import { routes } from './app.routes';
import { AssignmentBridgeService } from '@core/assignments-bridge/assignment-bridge.service';
import { AssignmentsService } from '@features/assignments/services/assignments.service';
import { provideProjectsApi } from '@features/projects/services/projects-api.providers';

/**
 * Arranque de Star Grow OS.
 *
 * Sólo cablea infraestructura global: los providers de `core` (configuración,
 * puertos externos, manejadores) y la cadena de interceptores. El detalle de
 * cada módulo vive en su carpeta.
 */
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideCore(environment),
    provideEnvironmentInitializer(loadDatePreferences),
    { provide: AssignmentBridgeService, useExisting: AssignmentsService },
    provideProjectsApi(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
      // Transición suave entre rutas cuando el navegador soporta la API.
      // En el resto, la entrada se resuelve con el respaldo CSS
      // (`src/styles/_route-transitions.scss`), así que la experiencia nunca
      // depende de esta característica.
      withViewTransitions({ onViewTransitionCreated: skipWhenMotionIsReduced }),
    ),
    // El interceptor de errores va primero: al ser el más externo observa los
    // fallos de toda la cadena y los normaliza antes de que lleguen al consumidor.
    provideHttpClient(
      withInterceptors([
        errorInterceptor,
        // Antes de avisar un fallo de red se intenta con la copia local.
        offlineInterceptor,
        authInterceptor,
        tenantInterceptor,
      ]),
    ),
    provideServiceWorker('ngsw-worker.js', {
      enabled: environment.pwa.enabled,
      registrationStrategy: environment.pwa.registrationStrategy,
    }),
  ],
};

/**
 * Omite la transición de vista si el usuario pidió reducir el movimiento.
 * La preferencia se consulta en el momento de la navegación para respetar los
 * cambios que ocurran durante la sesión.
 */
function skipWhenMotionIsReduced({ transition }: ViewTransitionInfo): void {
  if (prefersReducedMotion()) {
    transition.skipTransition();
  }
}

/** `true` si el sistema pide minimizar las animaciones. */
function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }

  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

