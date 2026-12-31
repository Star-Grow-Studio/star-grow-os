import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IconComponent } from '@shared/components/icon/icon.component';
import { SelectComponent, type SelectOption } from '@shared/components/select/select.component';
import { AreasService } from '../../services/areas.service';
import type { CreateProjectPhotoDto, ProjectItem, ProjectPhoto } from '../../models/project.model';
import { SheetDragDirective } from '@shared/directives/sheet-drag.directive';
import { trackChanges } from '@shared/utils/unsaved-changes';

interface StagedPhotoItem {
  readonly id: string;
  readonly code: string;
  readonly previewUrl: string;
  readonly fileName: string;
  readonly sizeLabel: string;
  readonly area: string;
  readonly caption: string;
}

type CameraModeState = 'closed' | 'requesting' | 'streaming' | 'captured' | 'error';

/** Valor del selector para "sin área". */
const GENERAL_AREA = '__general__';

const MAX_IMAGE_DIMENSION = 1440;
const JPEG_QUALITY = 0.82;

@Component({
  selector: 'sg-project-photos-drawer',
  standalone: true,
  imports: [SheetDragDirective, CommonModule, FormsModule, IconComponent, SelectComponent],
  templateUrl: './project-photos-drawer.component.html',
  styleUrl: './project-photos-drawer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectPhotosDrawerComponent implements OnDestroy {
  private readonly areasService = inject(AreasService);

  readonly isOpen = input<boolean>(false);
  readonly project = input.required<ProjectItem>();
  /** Área preseleccionada al abrir el panel desde un área. */
  readonly initialAreaId = input<string | null>(null);
  /** Archivos arrastrados sobre la galería: entran ya seleccionados. */
  readonly initialFiles = input<readonly File[]>([]);

  readonly closeDrawer = output<void>();
  readonly photosSaved = output<readonly CreateProjectPhotoDto[]>();

  private readonly videoRef = viewChild<ElementRef<HTMLVideoElement>>('cameraVideo');
  private readonly fileInputRef = viewChild<ElementRef<HTMLInputElement>>('fileInput');
  private readonly nativeCameraInputRef = viewChild<ElementRef<HTMLInputElement>>('nativeCameraInput');

  protected readonly stagedPhotos = signal<readonly StagedPhotoItem[]>([]);
  protected readonly defaultArea = signal<string>(GENERAL_AREA);
  protected readonly isDragging = signal<boolean>(false);
  protected readonly isProcessingFiles = signal<boolean>(false);
  protected readonly errorMessage = signal<string | null>(null);

  // Camera state
  protected readonly cameraState = signal<CameraModeState>('closed');
  protected readonly cameraError = signal<string | null>(null);
  protected readonly capturedPreviewUrl = signal<string | null>(null);
  protected readonly capturedSizeLabel = signal<string>('');
  protected readonly facingMode = signal<'environment' | 'user'>('environment');
  protected readonly hasMultipleCameras = signal<boolean>(false);

  private mediaStream: MediaStream | null = null;

  protected readonly areaOptions = computed<readonly SelectOption[]>(() => [
    { value: GENERAL_AREA, label: 'Fotos generales' },
    ...this.areasService.optionsOf(this.project().id),
  ]);

  protected readonly primaryButtonLabel = computed<string>(() => {
    const count = this.stagedPhotos().length;
    if (count === 0) return 'Subir fotos';
    if (count === 1) return 'Subir 1 foto';
    return `Subir ${count} fotos`;
  });

  private readonly changes = trackChanges(() => this.stagedPhotos().map((photo) => photo.id), () => this.isOpen());

  constructor() {
    effect(() => {
      if (this.isOpen()) {
        untracked(() => {
          this.resetState();
          this.changes.start();
          if (this.initialFiles().length) void this.processFiles([...this.initialFiles()]);
        });
      } else {
        this.stopCameraStream();
        this.cameraState.set('closed');
      }
    });
  }

  ngOnDestroy(): void {
    this.stopCameraStream();
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (!this.isOpen()) return;
    if (this.cameraState() !== 'closed') {
      this.closeCameraView();
      return;
    }
    this.onClose();
  }

  protected onClose(): void {
    this.changes.leave(() => this.close());
  }

  private close(): void {
    this.stopCameraStream();
    this.cameraState.set('closed');
    this.closeDrawer.emit();
  }

  // --- Drag & Drop + File Selection ---

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(true);
  }

  protected onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);

    const files = event.dataTransfer?.files;
    if (files && files.length > 0) {
      void this.processFiles(Array.from(files));
    }
  }

  protected openFilePicker(): void {
    this.fileInputRef()?.nativeElement?.click();
  }

  protected onFileSelect(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    if (inputEl.files && inputEl.files.length > 0) {
      void this.processFiles(Array.from(inputEl.files));
      inputEl.value = '';
    }
  }

  // --- Camera Flow (Desktop WebRTC + Mobile Native Fallback) ---

  protected onTakePhotoClick(): void {
    this.errorMessage.set(null);

    const isCoarsePointer =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;

    const hasMediaDevices =
      typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);

    // En móvil con cámara nativa priorizamos el disparador del sistema si es táctil
    // o si WebRTC no está disponible (por ejemplo, IP local sin HTTPS).
    if (isCoarsePointer || !hasMediaDevices) {
      this.nativeCameraInputRef()?.nativeElement?.click();
      return;
    }

    void this.openLiveCamera();
  }

  protected async openLiveCamera(): Promise<void> {
    this.cameraState.set('requesting');
    this.cameraError.set(null);
    this.capturedPreviewUrl.set(null);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      this.cameraState.set('error');
      this.cameraError.set(
        'No fue posible abrir la cámara en vivo desde este navegador. Usa el selector de archivos o la cámara del dispositivo.',
      );
      return;
    }

    try {
      this.stopCameraStream();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: this.facingMode() },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });

      this.mediaStream = stream;
      void this.detectMultipleCameras();
      this.cameraState.set('streaming');

      setTimeout(() => {
        const videoEl = this.videoRef()?.nativeElement;
        if (videoEl && this.mediaStream) {
          videoEl.srcObject = this.mediaStream;
          void videoEl.play().catch(() => undefined);
        }
      }, 40);
    } catch (err: unknown) {
      this.cameraState.set('error');
      const errorObj = err as { name?: string };
      if (errorObj?.name === 'NotAllowedError' || errorObj?.name === 'PermissionDeniedError') {
        this.cameraError.set(
          'Permiso de cámara denegado. Habilita el permiso en tu navegador o selecciona fotos desde tu equipo.',
        );
      } else if (errorObj?.name === 'NotFoundError' || errorObj?.name === 'DevicesNotFoundError') {
        this.cameraError.set('No se detectó ninguna cámara disponible en este dispositivo.');
      } else {
        this.cameraError.set('No fue posible iniciar la cámara. Intenta de nuevo o sube tus fotos desde el dispositivo.');
      }
    }
  }

  protected switchCamera(): void {
    this.facingMode.update((mode) => (mode === 'environment' ? 'user' : 'environment'));
    void this.openLiveCamera();
  }

  protected takeSnapshot(): void {
    const videoEl = this.videoRef()?.nativeElement;
    if (!videoEl || this.cameraState() !== 'streaming') return;

    const rawW = videoEl.videoWidth || 1280;
    const rawH = videoEl.videoHeight || 720;
    const { width, height } = this.fitDimensions(rawW, rawH, MAX_IMAGE_DIMENSION);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (this.facingMode() === 'user') {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }

    ctx.drawImage(videoEl, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);

    this.capturedPreviewUrl.set(dataUrl);
    this.capturedSizeLabel.set(this.estimateDataUrlSizeLabel(dataUrl));
    this.cameraState.set('captured');
    videoEl.pause();
  }

  protected retakeSnapshot(): void {
    this.capturedPreviewUrl.set(null);
    this.capturedSizeLabel.set('');
    this.cameraState.set('streaming');
    const videoEl = this.videoRef()?.nativeElement;
    if (videoEl) {
      void videoEl.play().catch(() => undefined);
    }
  }

  protected acceptCapturedPhoto(): void {
    const dataUrl = this.capturedPreviewUrl();
    if (!dataUrl) return;

    const code = this.nextSequentialCode(this.stagedPhotos().length);
    const item: StagedPhotoItem = {
      id: `stage-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      code,
      previewUrl: dataUrl,
      fileName: `${code}-captura.jpg`,
      sizeLabel: this.capturedSizeLabel() || 'Foto cámara',
      area: this.defaultArea(),
      caption: '',
    };

    this.stagedPhotos.update((curr) => [...curr, item]);
    this.closeCameraView();
  }

  protected openNativeCameraFallback(): void {
    this.closeCameraView();
    this.nativeCameraInputRef()?.nativeElement?.click();
  }

  protected closeCameraView(): void {
    this.stopCameraStream();
    this.capturedPreviewUrl.set(null);
    this.cameraError.set(null);
    this.cameraState.set('closed');
  }

  // --- Staged Photo Management ---

  protected updateDefaultArea(newArea: string): void {
    this.defaultArea.set(newArea);
  }

  protected applyDefaultAreaToAll(): void {
    const area = this.defaultArea();
    this.stagedPhotos.update((curr) => curr.map((item) => ({ ...item, area })));
  }

  protected updatePhotoArea(photoId: string, area: string): void {
    this.stagedPhotos.update((curr) =>
      curr.map((item) => (item.id === photoId ? { ...item, area } : item)),
    );
  }

  protected updatePhotoCaption(photoId: string, caption: string): void {
    this.stagedPhotos.update((curr) =>
      curr.map((item) => (item.id === photoId ? { ...item, caption } : item)),
    );
  }

  protected removeStagedPhoto(photoId: string): void {
    this.stagedPhotos.update((curr) => {
      const remaining = curr.filter((item) => item.id !== photoId);
      return remaining.map((item, idx) => ({
        ...item,
        code: this.nextSequentialCode(idx),
      }));
    });
  }

  protected onSubmit(): void {
    const items = this.stagedPhotos();
    if (items.length === 0) {
      this.errorMessage.set('Selecciona o toma al menos una fotografía para subir al proyecto.');
      return;
    }

    const dtos: CreateProjectPhotoDto[] = items.map((item) => ({
      areaId: item.area === GENERAL_AREA ? undefined : item.area,
      imageUrl: item.previewUrl,
      caption: item.caption.trim() || undefined,
      fileName: item.fileName,
      sizeLabel: item.sizeLabel,
      uploadedBy: this.project().owner || 'Responsable de obra',
    }));

    this.photosSaved.emit(dtos);
    this.close();
  }

  // --- Helpers ---

  private async processFiles(files: File[]): Promise<void> {
    const imageFiles = files.filter((file) => file.type.startsWith('image/'));
    if (imageFiles.length === 0) {
      this.errorMessage.set('Solo se admiten archivos de imagen (JPG, PNG, WEBP).');
      return;
    }

    this.errorMessage.set(null);
    this.isProcessingFiles.set(true);

    try {
      const baseIndex = this.stagedPhotos().length;
      const area = this.defaultArea();
      const processed: StagedPhotoItem[] = [];

      for (let i = 0; i < imageFiles.length; i++) {
        const file = imageFiles[i];
        const result = await this.compressOrReadImage(file);
        const code = this.nextSequentialCode(baseIndex + i);

        processed.push({
          id: `stage-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          code,
          previewUrl: result.dataUrl,
          fileName: file.name,
          sizeLabel: result.sizeLabel,
          area,
          caption: '',
        });
      }

      this.stagedPhotos.update((curr) => [...curr, ...processed]);
    } finally {
      this.isProcessingFiles.set(false);
    }
  }

  private compressOrReadImage(file: File): Promise<{ dataUrl: string; sizeLabel: string }> {
    return new Promise((resolve) => {
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();

      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        try {
          const { width, height } = this.fitDimensions(
            img.naturalWidth || img.width,
            img.naturalHeight || img.height,
            MAX_IMAGE_DIMENSION,
          );

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');

          if (!ctx) {
            this.readAsDataUrlFallback(file).then(resolve);
            return;
          }

          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
          resolve({
            dataUrl,
            sizeLabel: this.estimateDataUrlSizeLabel(dataUrl),
          });
        } catch {
          this.readAsDataUrlFallback(file).then(resolve);
        }
      };

      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        this.readAsDataUrlFallback(file).then(resolve);
      };

      img.src = objectUrl;
    });
  }

  private readAsDataUrlFallback(file: File): Promise<{ dataUrl: string; sizeLabel: string }> {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const dataUrl = (e.target?.result as string) || '';
        resolve({
          dataUrl,
          sizeLabel: this.formatBytes(file.size),
        });
      };
      reader.readAsDataURL(file);
    });
  }

  private fitDimensions(
    width: number,
    height: number,
    maxDimension: number,
  ): { width: number; height: number } {
    if (width <= maxDimension && height <= maxDimension) {
      return { width: Math.max(1, width), height: Math.max(1, height) };
    }
    if (width >= height) {
      const ratio = maxDimension / width;
      return { width: maxDimension, height: Math.max(1, Math.round(height * ratio)) };
    }
    const ratio = maxDimension / height;
    return { width: Math.max(1, Math.round(width * ratio)), height: maxDimension };
  }

  private estimateDataUrlSizeLabel(dataUrl: string): string {
    const commaIdx = dataUrl.indexOf(',');
    const base64Length = commaIdx >= 0 ? dataUrl.length - commaIdx - 1 : dataUrl.length;
    const bytes = Math.floor(base64Length * 0.75);
    return this.formatBytes(bytes);
  }

  private formatBytes(bytes: number): string {
    if (bytes >= 1024 * 1024) {
      return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    }
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }

  private nextSequentialCode(stagedOffset: number): string {
    const existingPhotos: readonly ProjectPhoto[] = this.project().photos ?? [];
    let maxSeq = 0;
    for (const ph of existingPhotos) {
      const match = ph.code.match(/(\d+)$/);
      if (match) {
        const num = Number.parseInt(match[1], 10);
        if (!Number.isNaN(num) && num > maxSeq) {
          maxSeq = num;
        }
      }
    }
    return `FOT-${String(maxSeq + stagedOffset + 1).padStart(3, '0')}`;
  }

  private resetState(): void {
    this.stagedPhotos.set([]);
    this.isDragging.set(false);
    this.isProcessingFiles.set(false);
    this.errorMessage.set(null);
    this.cameraState.set('closed');
    this.cameraError.set(null);
    this.capturedPreviewUrl.set(null);

    this.defaultArea.set(this.initialAreaId() || GENERAL_AREA);
  }

  private stopCameraStream(): void {
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop());
      this.mediaStream = null;
    }
    const videoEl = this.videoRef()?.nativeElement;
    if (videoEl) {
      videoEl.srcObject = null;
    }
  }

  private async detectMultipleCameras(): Promise<void> {
    try {
      if (navigator?.mediaDevices?.enumerateDevices) {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const cameras = devices.filter((d) => d.kind === 'videoinput');
        this.hasMultipleCameras.set(cameras.length > 1);
      }
    } catch {
      this.hasMultipleCameras.set(false);
    }
  }
}
