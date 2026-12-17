import { effect, inject } from '@angular/core';

import { SessionService } from '@core/auth/services/session.service';
import { ApiService } from '@core/http/api.service';

import { DateFormatService, type DatePreferences } from './date-format.service';

/** Al iniciar sesión trae las preferencias de fecha de la persona. */
export function loadDatePreferences(): void {
  const session = inject(SessionService);
  const api = inject(ApiService);
  const dates = inject(DateFormatService);
  effect(() => {
    if (!session.isAuthenticated()) return;
    api.get<DatePreferences>('/me/preferences', { silentError: true }).subscribe({
      next: ({ timezone, dateFormat }) => dates.preferences.set({ timezone, dateFormat }),
      error: () => undefined,
    });
  });
}
