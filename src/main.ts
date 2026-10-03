import { bootstrapApplication } from '@angular/platform-browser';

import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

bootstrapApplication(AppComponent, appConfig).catch((error: unknown) => {
  // En el arranque aún no hay DI fiable disponible: se registra en consola.
  // Los errores posteriores pasan por el ErrorHandler global (core/error-handler).
  console.error('[Star Grow OS] Error al arrancar la aplicación', error);
});
