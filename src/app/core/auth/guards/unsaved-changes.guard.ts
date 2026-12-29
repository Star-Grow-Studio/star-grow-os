import { inject } from '@angular/core';

import { SessionService } from '@core/auth/services/session.service';
import { UnsavedChangesService } from '@shared/utils/unsaved-changes';

/**
 * Pregunta antes de cambiar de página si algún formulario abierto tiene cambios sin guardar.
 * Va en la raíz de cada área y cubre todas sus rutas. Sin sesión no retiene a nadie.
 */
export const unsavedChangesGuard = (): boolean | Promise<boolean> =>
  inject(SessionService).isAuthenticated() ? inject(UnsavedChangesService).canLeave() : true;
