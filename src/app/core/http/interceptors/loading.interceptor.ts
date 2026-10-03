import { inject } from '@angular/core';
import type { HttpInterceptorFn } from '@angular/common/http';
import { finalize } from 'rxjs';

import { SKIP_LOADING } from '@core/http/http-context.tokens';
import { LoadingService } from '@core/loading/services/loading.service';

/**
 * Indicador global de carga.
 *
 * Usa `finalize` para que el contador nunca quede desincronizado, ni siquiera
 * si la petición falla o se cancela.
 */
export const loadingInterceptor: HttpInterceptorFn = (request, next) => {
  const loading = inject(LoadingService);

  if (request.context.get(SKIP_LOADING)) {
    return next(request);
  }

  loading.show();

  return next(request).pipe(finalize(() => loading.hide()));
};
