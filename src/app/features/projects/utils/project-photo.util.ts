import type { ProjectPhoto } from '../models/project.model';

const SHORT_MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'] as const;
const DEFAULT_AREA = 'Fotos generales';

/** Foto tal como la devuelve `api-stos` (módulo genérico de archivos). */
export interface PhotoFileDto {
  readonly id: string;
  readonly fileName: string;
  readonly sizeBytes: number;
  readonly metadata: Readonly<Record<string, string>>;
  readonly createdAt: string;
  /** URL firmada y temporal, relativa a la raíz de la API. */
  readonly url: string;
}

/** Código corto y estable (no cambia si se borran otras fotos). */
export function photoCode(id: string): string {
  return `FOT-${id.replace(/-/g, '').slice(0, 4).toUpperCase()}`;
}

export function formatPhotoDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  return `${date.getDate()} ${SHORT_MONTHS[date.getMonth()]} ${date.getFullYear()} · ${time}`;
}

export function formatFileSize(bytes: number): string {
  return bytes > 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** `resolveUrl` convierte la ruta relativa de la API en una URL absoluta. */
export function toProjectPhoto(dto: PhotoFileDto, resolveUrl: (path: string) => string): ProjectPhoto {
  return {
    id: dto.id,
    code: photoCode(dto.id),
    areaId: dto.metadata['areaId'] || undefined,
    // `area` (texto) solo existe en fotos anteriores a las áreas.
    area: dto.metadata['area'] || DEFAULT_AREA,
    date: formatPhotoDate(dto.createdAt),
    imageUrl: resolveUrl(dto.url),
    caption: dto.metadata['caption'] || undefined,
    fileName: dto.fileName,
    sizeLabel: formatFileSize(dto.sizeBytes),
  };
}

/** Convierte la imagen que genera la cámara/compresión (data URL) en un archivo subible. */
export function dataUrlToBlob(dataUrl: string): Blob {
  const comma = dataUrl.indexOf(',');
  const mime = /^data:([^;,]+)/.exec(dataUrl)?.[1] ?? 'application/octet-stream';
  const binary = atob(dataUrl.slice(comma + 1));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}
