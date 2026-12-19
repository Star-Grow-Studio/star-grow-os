import { describe, expect, it } from 'vitest';

import { dataUrlToBlob, formatFileSize, photoCode, toProjectPhoto } from './project-photo.util';

describe('project-photo.util', () => {
  it('genera un código corto y estable a partir del id', () => {
    expect(photoCode('3f9a1c2e-0000-4000-8000-000000000000')).toBe('FOT-3F9A');
  });

  it('formatea el tamaño en KB o MB', () => {
    expect(formatFileSize(500)).toBe('1 KB');
    expect(formatFileSize(150 * 1024)).toBe('150 KB');
    expect(formatFileSize(3.5 * 1024 * 1024)).toBe('3.5 MB');
  });

  it('traduce la foto del servidor al modelo de la interfaz', () => {
    const photo = toProjectPhoto(
      {
        id: '3f9a1c2e-0000-4000-8000-000000000000',
        fileName: 'a.png',
        sizeBytes: 2048,
        metadata: { area: 'Fachada', caption: 'Vista' },
        createdAt: '2026-12-06T17:11:00.000Z',
        url: 'files/x/content?exp=1&sig=2',
      },
      (path) => `http://api/${path}`,
    );
    expect(photo).toMatchObject({
      code: 'FOT-3F9A',
      area: 'Fachada',
      caption: 'Vista',
      imageUrl: 'http://api/files/x/content?exp=1&sig=2',
      sizeLabel: '2 KB',
    });
  });

  it('sin área en los metadatos usa "Fotos generales"', () => {
    const photo = toProjectPhoto(
      { id: 'a-b', fileName: 'a.png', sizeBytes: 1, metadata: {}, createdAt: '', url: 'u' },
      (p) => p,
    );
    expect(photo.area).toBe('Fotos generales');
    expect(photo.caption).toBeUndefined();
  });

  it('convierte una data URL en un Blob con su tipo y tamaño', () => {
    const blob = dataUrlToBlob(`data:image/jpeg;base64,${btoa('hola')}`);
    expect(blob.type).toBe('image/jpeg');
    expect(blob.size).toBe(4);
  });
});
