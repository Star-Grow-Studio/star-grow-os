/** Reduce una imagen y la devuelve incrustada, lista para guardarla junto a los demás datos. */
export async function toSmallDataUrl(
  file: Blob,
  maxSide = 256,
  type: 'image/webp' | 'image/png' = 'image/webp',
): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL(type, 0.85);
}
