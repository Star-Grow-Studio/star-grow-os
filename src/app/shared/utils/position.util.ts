import { Observable } from 'rxjs';

import { createAppError } from '@shared/models/app-error.model';

export interface DevicePosition {
  readonly latitude: number;
  readonly longitude: number;
  readonly accuracy: number;
}

/** Mensaje para cada motivo por el que el navegador no entrega la posición. */
const POSITION_ERRORS: Record<number, string> = {
  1: 'El permiso de ubicación está bloqueado. Actívalo desde el candado de la barra de direcciones.',
  2: 'No pudimos detectar tu ubicación. Revisa que el GPS o la ubicación del equipo estén activos.',
  3: 'La ubicación tardó demasiado. Inténtalo de nuevo en un lugar con mejor señal.',
};
const UNSUPPORTED = 'Activa la ubicación y concede el permiso para continuar.';

/** Posición actual del dispositivo; falla con un mensaje que se puede mostrar tal cual. */
export function currentPosition(): Observable<DevicePosition> {
  return new Observable((subscriber) => {
    const fail = (code?: number) => {
      const message = (code && POSITION_ERRORS[code]) || UNSUPPORTED;
      subscriber.error(createAppError({ kind: 'unknown', userMessage: message, technicalMessage: message }));
    };
    if (!navigator.geolocation) return fail();
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        subscriber.next({ latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy });
        subscriber.complete();
      },
      (error) => fail(error.code),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );
  });
}
