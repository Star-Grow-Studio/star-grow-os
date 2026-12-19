/** Proyección Web Mercator, la de los mosaicos de OpenStreetMap. */
export const TILE_SIZE = 256;

export interface GeoPoint {
  readonly latitude: number;
  readonly longitude: number;
}

export interface Pixel {
  readonly x: number;
  readonly y: number;
}

const worldSize = (zoom: number) => TILE_SIZE * 2 ** zoom;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function toPixel({ latitude, longitude }: GeoPoint, zoom: number): Pixel {
  const size = worldSize(zoom);
  const sin = Math.sin((clamp(latitude, -85, 85) * Math.PI) / 180);
  return {
    x: ((longitude + 180) / 360) * size,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size,
  };
}

export function toPoint({ x, y }: Pixel, zoom: number): GeoPoint {
  const size = worldSize(zoom);
  const latitude = (Math.atan(Math.sinh(Math.PI * (1 - (2 * clamp(y, 0, size)) / size))) * 180) / Math.PI;
  const longitude = ((((x / size) * 360) % 360) + 360) % 360 - 180;
  return { latitude: Number(latitude.toFixed(6)), longitude: Number(longitude.toFixed(6)) };
}

export function metersPerPixel(latitude: number, zoom: number): number {
  return (156543.03392 * Math.cos((latitude * Math.PI) / 180)) / 2 ** zoom;
}
