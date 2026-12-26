import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  afterNextRender,
  computed,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

import { IconComponent } from '@shared/components/icon/icon.component';

import type { PhotoCapture } from '../../services/assignments-api.service';
import { distanceMeters } from '../../utils/geo.util';

/**
 * Cámara en vivo para evidencias: no hay selector de archivos, así que no se puede elegir
 * de la galería. Solo permite disparar dentro del perímetro (el servidor lo vuelve a validar).
 * Se crea al abrir y se destruye al cerrar.
 */
@Component({
  selector: 'sg-field-camera',
  standalone: true,
  imports: [IconComponent],
  templateUrl: './field-camera.component.html',
  styleUrl: './field-camera.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FieldCameraComponent implements OnDestroy {
  readonly latitude = input.required<number>();
  readonly longitude = input.required<number>();
  readonly radiusMeters = input.required<number>();
  readonly busy = input(false);
  readonly error = input<string | null>(null);

  readonly closeCamera = output<void>();
  readonly capture = output<PhotoCapture>();

  private readonly video = viewChild.required<ElementRef<HTMLVideoElement>>('video');
  private stream: MediaStream | null = null;
  private watchId: number | null = null;
  private destroyed = false;

  protected readonly ready = signal(false);
  protected readonly cameraError = signal<string | null>(null);
  protected readonly gpsError = signal<string | null>(null);
  protected readonly position = signal<GeolocationCoordinates | null>(null);
  protected readonly distance = computed(() => {
    const p = this.position();
    return p ? Math.round(distanceMeters(this.latitude(), this.longitude(), p.latitude, p.longitude)) : null;
  });
  protected readonly inside = computed(() => {
    const d = this.distance();
    return d !== null && d <= this.radiusMeters();
  });

  constructor() {
    afterNextRender(() => {
      void this.startCamera();
      this.watchPosition();
    });
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.stream?.getTracks().forEach((track) => track.stop());
    if (this.watchId !== null) navigator.geolocation.clearWatch(this.watchId);
  }

  protected shoot(): void {
    const video = this.video().nativeElement;
    const position = this.position();
    if (!position || !this.inside() || !this.ready() || this.busy()) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const { latitude, longitude, accuracy } = position;
        this.capture.emit({ blob, latitude, longitude, accuracy });
      },
      'image/jpeg',
      0.85,
    );
  }

  private async startCamera(): Promise<void> {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 } },
        audio: false,
      });
      if (this.destroyed) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      this.stream = stream;
      const video = this.video().nativeElement;
      // El atributo no basta en un elemento creado por script: sin esto el navegador puede negarse a reproducir.
      video.muted = true;
      video.srcObject = stream;
      await video.play();
      this.ready.set(true);
    } catch {
      this.cameraError.set(
        'No se pudo abrir la cámara. Concede el permiso (en el celular se necesita HTTPS) y vuelve a intentarlo.',
      );
    }
  }

  private watchPosition(): void {
    if (!navigator.geolocation) {
      this.gpsError.set('Este dispositivo no permite obtener la ubicación.');
      return;
    }
    this.watchId = navigator.geolocation.watchPosition(
      (p) => {
        this.gpsError.set(null);
        this.position.set(p.coords);
      },
      () => this.gpsError.set('Activa la ubicación y concede el permiso para tomar fotos.'),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );
  }
}
