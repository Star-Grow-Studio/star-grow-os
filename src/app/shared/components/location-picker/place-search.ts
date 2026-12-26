import type { GeoPoint } from './map-math';

/**
 * Búsqueda de lugares con Photon (datos de OpenStreetMap, pensado para buscar
 * mientras se escribe). Se usa `fetch` y no el `ApiService` a propósito: los
 * interceptores añadirían la sesión del usuario a una petición a un tercero.
 */
const PHOTON = 'https://photon.komoot.io';

export interface Place {
  readonly id: string;
  /** Nombre principal: el lugar, o la dirección si no tiene nombre. */
  readonly title: string;
  /** Contexto: dirección, barrio, ciudad y país. */
  readonly subtitle: string;
  readonly point: GeoPoint;
  /** Acercamiento adecuado para el tipo de lugar (una casa de cerca, un país de lejos). */
  readonly zoom: number;
}

interface PhotonFeature {
  readonly geometry: { readonly coordinates: readonly [number, number] };
  readonly properties: {
    readonly osm_type?: string;
    readonly osm_id?: number;
    readonly type?: string;
    readonly name?: string;
    readonly street?: string;
    readonly housenumber?: string;
    readonly locality?: string;
    readonly district?: string;
    readonly city?: string;
    readonly county?: string;
    readonly state?: string;
    readonly country?: string;
  };
}

const ZOOM_BY_TYPE: Record<string, number> = {
  house: 18,
  street: 17,
  locality: 15,
  district: 14,
  city: 12,
  county: 10,
  state: 8,
  country: 5,
};

/** OSM a veces junta varios valores con «;»: nos quedamos con el primero. */
const first = (value?: string) => value?.split(';')[0].trim() || undefined;

function toPlace({ geometry, properties: p }: PhotonFeature, index: number): Place {
  const address = [first(p.street), p.housenumber].filter(Boolean).join(' ');
  const title = first(p.name) || address || p.city || p.state || p.country || 'Lugar sin nombre';
  const context = [p.name ? address : '', p.locality ?? p.district, p.city, p.state, p.country];
  const parts = [...new Set(context.filter((part): part is string => !!part && part !== title))];
  // «Bogotá» sobra si después viene «Bogotá, Distrito Capital».
  const subtitle = parts.filter((part) => !parts.some((other) => other !== part && other.startsWith(`${part},`))).join(', ');
  const [longitude, latitude] = geometry.coordinates;
  return {
    id: `${p.osm_type ?? ''}${p.osm_id ?? index}`,
    title,
    subtitle,
    point: { latitude, longitude },
    zoom: ZOOM_BY_TYPE[p.type ?? ''] ?? 16,
  };
}

async function photon(path: string, params: Record<string, string | number>, signal: AbortSignal) {
  const query = new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)]));
  const response = await fetch(`${PHOTON}${path}?${query}`, { signal });
  if (!response.ok) throw new Error(`Photon ${response.status}`);
  return ((await response.json()) as { features: PhotonFeature[] }).features;
}

/** Lugares que coinciden con el texto, priorizando los cercanos a `near`. */
export async function searchPlaces(text: string, near: GeoPoint, zoom: number, signal: AbortSignal): Promise<Place[]> {
  const features = await photon(
    '/api/',
    // Con el mapa muy alejado (vista de país) el sesgo sería débil: como mínimo, el de una región.
    { q: text, limit: 6, lat: near.latitude, lon: near.longitude, zoom: Math.min(Math.max(zoom, 10), 14) },
    signal,
  );
  return features.map(toPlace);
}

/** Dirección legible del punto, o `null` si no hay nada cerca. */
export async function describePoint(point: GeoPoint, signal: AbortSignal): Promise<string | null> {
  const [feature] = await photon('/reverse', { lat: point.latitude, lon: point.longitude, limit: 1 }, signal);
  if (!feature) return null;
  // Para un punto importa la dirección, no el nombre del negocio que haya encima.
  const p = feature.properties;
  const street = [first(p.street), p.housenumber].filter(Boolean).join(' ');
  const name = first(p.name);
  const parts = [street || name, p.locality ?? p.district, p.city ?? p.county, p.city ? undefined : p.state];
  return [...new Set(parts.filter(Boolean))].join(', ') || null;
}
