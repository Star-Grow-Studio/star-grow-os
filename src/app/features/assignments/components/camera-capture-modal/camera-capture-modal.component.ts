import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  effect,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { IconComponent } from '@shared/components/icon/icon.component';
import type { AddEvidenceDto } from '../../models/assignment.model';

export type CameraCaptureState = 'requesting' | 'streaming' | 'captured' | 'uploading' | 'error';

@Component({
  selector: 'sg-camera-capture-modal',
  standalone: true,
  imports: [CommonModule, IconComponent],
  templateUrl: './camera-capture-modal.component.html',
  styleUrl: './camera-capture-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CameraCaptureModalComponent implements OnDestroy {
  readonly isOpen = input<boolean>(false);
  readonly assignmentId = input.required<string>();
  readonly assignmentCode = input<string>('A-000');
  readonly currentCount = input<number>(0);
  readonly maxCount = input<number>(5);

  readonly closeModal = output<void>();
  readonly evidenceCaptured = output<AddEvidenceDto>();

  // Elementos del DOM para la captura directa
  readonly videoRef = viewChild<ElementRef<HTMLVideoElement>>('videoElement');
  readonly nativeCameraInputRef = viewChild<ElementRef<HTMLInputElement>>('nativeCameraInput');

  // Estados reactivos
  protected readonly state = signal<CameraCaptureState>('requesting');
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly capturedDataUrl = signal<string | null>(null);
  protected readonly capturedSizeBytes = signal<number>(0);
  protected readonly facingMode = signal<'environment' | 'user'>('environment');
  protected readonly hasMultipleCameras = signal<boolean>(false);
  protected readonly isAcquiringGps = signal<boolean>(false);
  protected readonly gpsCoordinates = signal<{ lat: number; lng: number } | null>(null);
  protected readonly isHttpInsecure = signal<boolean>(false);

  private mediaStream: MediaStream | null = null;

  constructor() {
    effect(() => {
      const open = this.isOpen();
      if (open) {
        this.resetCapture();
        this.initCamera();
        this.requestGeolocation();
      } else {
        this.stopCamera();
      }
    });
  }

  ngOnDestroy(): void {
    this.stopCamera();
  }

  /**
   * Inicia el flujo de video en vivo solicitando permiso directo de cámara (`getUserMedia`).
   * No permite ni abre ningún selector de galería.
   */
  async initCamera(): Promise<void> {
    this.state.set('requesting');
    this.errorMessage.set(null);

    const isSecure = typeof window !== 'undefined' ? window.isSecureContext : false;
    this.isHttpInsecure.set(!isSecure);

    const hasGetUserMedia =
      typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function';

    // Verificación de disponibilidad de la API de cámara
    if (!hasGetUserMedia) {
      this.state.set('error');
      if (!isSecure) {
        this.errorMessage.set(
          'iOS y navegadores móviles requieren HTTPS para transmitir video WebRTC en vivo. Puedes tomar la fotografía directamente con la cámara de tu dispositivo usando el botón inferior, o acceder mediante una conexión segura HTTPS.'
        );
      } else {
        this.errorMessage.set(
          'Tu navegador o dispositivo no soporta acceso directo a la cámara (WebRTC getUserMedia). Puedes tomar la foto utilizando la cámara del dispositivo.'
        );
      }
      return;
    }

    try {
      this.stopCamera();

      const constraints: MediaStreamConstraints = {
        video: {
          facingMode: { ideal: this.facingMode() },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      this.mediaStream = stream;

      // Detectar si hay más de una cámara para habilitar el botón de alternar
      this.checkMultipleCameras();

      // Enlazar stream al elemento <video>
      const videoEl = this.videoRef()?.nativeElement;
      if (videoEl) {
        videoEl.srcObject = stream;
        await videoEl.play();
      }

      this.state.set('streaming');
    } catch (err: unknown) {
      this.state.set('error');
      const errorObj = err as { name?: string; message?: string };
      if (errorObj?.name === 'NotAllowedError' || errorObj?.name === 'PermissionDeniedError') {
        this.errorMessage.set(
          'Permiso de cámara denegado. Para registrar evidencias fotográficas, habilita los permisos de cámara en la configuración de tu navegador.'
        );
      } else if (errorObj?.name === 'NotFoundError' || errorObj?.name === 'DevicesNotFoundError') {
        this.errorMessage.set(
          'No se encontró ninguna cámara disponible en el dispositivo.'
        );
      } else {
        this.errorMessage.set(
          'No fue posible iniciar la cámara. Verifica que ninguna otra aplicación esté usándola y reintenta.'
        );
      }
    }
  }

  /** Detiene los tracks de hardware de la cámara para ahorrar batería y respetar privacidad */
  stopCamera(): void {
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop());
      this.mediaStream = null;
    }
    const videoEl = this.videoRef()?.nativeElement;
    if (videoEl) {
      videoEl.srcObject = null;
    }
  }

  /** Alterna entre cámara trasera (environment) y cámara delantera (user) */
  switchCamera(): void {
    const nextMode = this.facingMode() === 'environment' ? 'user' : 'environment';
    this.facingMode.set(nextMode);
    this.initCamera();
  }

  /**
   * Captura el fotograma actual del elemento <video> dibujándolo en un <canvas> de alta resolución.
   */
  takeSnapshot(): void {
    const video = this.videoRef()?.nativeElement;
    if (!video || this.state() !== 'streaming') return;

    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Si es cámara delantera, reflejar horizontalmente para vista natural
    if (this.facingMode() === 'user') {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }

    ctx.drawImage(video, 0, 0, width, height);

    // Obtener data URL en calidad JPEG alta
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    this.capturedDataUrl.set(dataUrl);

    // Estimar tamaño en bytes
    const base64Length = dataUrl.length - (dataUrl.indexOf(',') + 1);
    const byteSize = Math.floor(base64Length * 0.75);
    this.capturedSizeBytes.set(byteSize);

    this.state.set('captured');
    // Pausar video de fondo
    video.pause();
  }

  /**
   * Dispara directamente la cámara nativa del dispositivo móvil (iOS/Android).
   * Funciona bajo HTTP y HTTPS sin requerir WebRTC en el navegador.
   */
  triggerNativeCamera(): void {
    const input = this.nativeCameraInputRef()?.nativeElement;
    if (input) {
      input.value = '';
      input.click();
    }
  }

  /**
   * Procesa la imagen capturada por la cámara del dispositivo móvil.
   */
  onNativePhotoSelected(event: Event): void {
    const target = event.target as HTMLInputElement;
    const file = target?.files?.[0];
    if (!file) return;

    this.state.set('requesting');
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      this.capturedDataUrl.set(result);
      this.capturedSizeBytes.set(file.size);
      this.state.set('captured');
    };
    reader.onerror = () => {
      this.state.set('error');
      this.errorMessage.set('Ocurrió un error al leer la fotografía capturada desde el dispositivo.');
    };
    reader.readAsDataURL(file);
  }

  /** Permite al operario descartar la foto tomada y volver al flujo en vivo o disparador */
  retakeSnapshot(): void {
    this.capturedDataUrl.set(null);
    this.capturedSizeBytes.set(0);

    const hasGetUserMedia =
      typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function';

    if (hasGetUserMedia) {
      this.state.set('streaming');
      const video = this.videoRef()?.nativeElement;
      if (video) {
        video.play().catch(() => {});
      }
    } else {
      this.state.set('error');
    }
  }

  /**
   * Confirma la fotografía y emite el DTO de evidencia.
   */
  confirmAndUpload(): void {
    const dataUrl = this.capturedDataUrl();
    if (!dataUrl) return;

    this.state.set('uploading');

    const timestamp = Date.now();
    const fileName = `EVID-${this.assignmentCode()}-${timestamp.toString().slice(-4)}.jpg`;
    const coords = this.gpsCoordinates();

    const dto: AddEvidenceDto = {
      assignmentId: this.assignmentId(),
      fileName,
      mimeType: 'image/jpeg',
      fileSizeBytes: this.capturedSizeBytes() || 1250000,
      url: dataUrl,
      latitude: coords?.lat ?? 10.96854,
      longitude: coords?.lng ?? -74.78132,
    };

    // Breve timeout simulando subida segura de imagen
    setTimeout(() => {
      this.evidenceCaptured.emit(dto);
      this.onClose();
    }, 400);
  }

  onClose(): void {
    this.stopCamera();
    this.closeModal.emit();
  }

  protected getFormattedSize(): string {
    const bytes = this.capturedSizeBytes();
    if (bytes === 0) return '0 KB';
    if (bytes >= 1024 * 1024) {
      return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    }
    return `${Math.round(bytes / 1024)} KB`;
  }

  private resetCapture(): void {
    this.state.set('requesting');
    this.capturedDataUrl.set(null);
    this.capturedSizeBytes.set(0);
    this.errorMessage.set(null);
  }

  private async checkMultipleCameras(): Promise<void> {
    try {
      if (navigator?.mediaDevices?.enumerateDevices) {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoInputs = devices.filter((d) => d.kind === 'videoinput');
        this.hasMultipleCameras.set(videoInputs.length > 1);
      }
    } catch {
      this.hasMultipleCameras.set(false);
    }
  }

  private requestGeolocation(): void {
    if (!navigator?.geolocation) {
      return;
    }
    this.isAcquiringGps.set(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        this.gpsCoordinates.set({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        this.isAcquiringGps.set(false);
      },
      () => {
        this.isAcquiringGps.set(false);
      },
      { timeout: 8000, enableHighAccuracy: true }
    );
  }
}
