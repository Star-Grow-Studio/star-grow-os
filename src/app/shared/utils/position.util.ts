import { Observable } from 'rxjs';

import { createAppError } from '@shared/models/app-error.model';

export interface DevicePosition {
  readonly latitude: number;
  readonly longitude: number;
  readonly accuracy: number;
}

/** Posición actual del dispositivo; falla con un mensaje que se puede mostrar tal cual. */
export function currentPosition(): Observable<DevicePosition> {
  return new Observable((subscriber) => {
    const fail = () => {
      const message = 'Activa la ubicación y concede el permiso para continuar.';
      subscriber.error(createAppError({ kind: 'unknown', userMessage: message, technicalMessage: message }));
    };
    if (!navigator.geolocation) return fail();
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        subscriber.next({ latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy });
        subscriber.complete();
      },
      fail,
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );
  });
}
