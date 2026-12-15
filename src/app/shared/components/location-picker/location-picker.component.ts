import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  model,
  signal,
  untracked,
  viewChild,
} from '@angular/core';

import { ApiService } from '@core/http/api.service';
import { ButtonComponent } from '@shared/components/button/button.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import { currentPosition } from '@shared/utils/position.util';

import { TILE_SIZE, metersPerPixel, toPixel, toPoint, type GeoPoint } from './map-math';

const TILES = 'https://tile.openstreetmap.org';
const SEARCH = 'https://nominatim.openstreetmap.org/search';
/** Vista inicial cuando aún no hay punto: Colombia. */
const DEFAULT_CENTER: GeoPoint = { latitude: 4.65, longitude: -74.1 };
const DEFAULT_ZOOM = 6;
const PLACE_ZOOM = 16;
const MIN_ZOOM = 3;
const MAX_ZOOM = 19;
/** Movimiento a partir del cual es un arrastre y no un clic. */
const DRAG_THRESHOLD = 4;

interface SearchResult {
  readonly lat: string;
  readonly lon: string;
  readonly display_name: string;
}

/** Mapa para elegir un punto: clic para marcar, arrastre para moverse y búsqueda por dirección. */
@Component({
  selector: 'sg-location-picker',
  imports: [ButtonComponent, IconComponent],
  templateUrl: './location-picker.component.html',
  styleUrl: './location-picker.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LocationPickerComponent {
  private readonly api = inject(ApiService);
  private readonly mapRef = viewChild.required<ElementRef<HTMLElement>>('map');

  readonly value = model<GeoPoint | null>(null);
  /** Radio permitido en metros; se dibuja alrededor del punto. */
  readonly radius = input(0);

  protected readonly center = signal<GeoPoint>(DEFAULT_CENTER);
  protected readonly zoom = signal(DEFAULT_ZOOM);
  private readonly size = signal({ width: 600, height: 288 });

  protected readonly query = signal('');
  protected readonly results = signal<readonly SearchResult[]>([]);
  protected readonly message = signal<string | null>(null);
  protected readonly busy = signal(false);

  private drag: { x: number; y: number; moved: boolean } | null = null;
  /** Punto marcado desde el propio mapa: no hace falta recentrar. */
  private picked: GeoPoint | null = null;

  /** Esquina superior izquierda de la vista, en píxeles del mundo. */
  private readonly origin = computed(() => {
    const center = toPixel(this.center(), this.zoom());
    const { width, height } = this.size();
    return { x: center.x - width / 2, y: center.y - height / 2 };
  });

  protected readonly tiles = computed(() => {
    const zoom = this.zoom();
    const origin = this.origin();
    const { width, height } = this.size();
    const count = 2 ** zoom;
    const tiles: { key: string; src: string; x: number; y: number }[] = [];
    for (let col = Math.floor(origin.x / TILE_SIZE); col * TILE_SIZE < origin.x + width; col++) {
      for (let row = Math.floor(origin.y / TILE_SIZE); row * TILE_SIZE < origin.y + height; row++) {
        if (row < 0 || row >= count) continue;
        tiles.push({
          key: `${zoom}/${col}/${row}`,
          src: `${TILES}/${zoom}/${((col % count) + count) % count}/${row}.png`,
          x: col * TILE_SIZE - origin.x,
          y: row * TILE_SIZE - origin.y,
        });
      }
    }
    return tiles;
  });

  protected readonly marker = computed(() => {
    const point = this.value();
    if (!point) return null;
    const pixel = toPixel(point, this.zoom());
    const origin = this.origin();
    return {
      x: pixel.x - origin.x,
      y: pixel.y - origin.y,
      diameter: (this.radius() * 2) / metersPerPixel(point.latitude, this.zoom()),
    };
  });

  constructor() {
    // Un punto que llega de fuera (guardado, escrito o del GPS) se muestra de cerca.
    effect(() => {
      const point = this.value();
      if (!point || point === this.picked) return;
      this.center.set(point);
      untracked(() => this.zoom.update((zoom) => Math.max(zoom, PLACE_ZOOM)));
    });

    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      if (typeof ResizeObserver === 'undefined') return;
      const element = this.mapRef().nativeElement;
      const observer = new ResizeObserver(() => {
        if (element.clientWidth) this.size.set({ width: element.clientWidth, height: element.clientHeight });
      });
      observer.observe(element);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  /** Marca el punto que está en esas coordenadas de la vista. */
  pickAt(x: number, y: number): void {
    const origin = this.origin();
    this.picked = toPoint({ x: origin.x + x, y: origin.y + y }, this.zoom());
    this.value.set(this.picked);
  }

  protected changeZoom(step: number): void {
    // Acerca sobre el punto marcado, que es lo que se está ajustando.
    const point = this.value();
    if (point) this.center.set(point);
    this.zoom.update((zoom) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom + step)));
  }

  private pan(dx: number, dy: number): void {
    const center = toPixel(this.center(), this.zoom());
    this.center.set(toPoint({ x: center.x - dx, y: center.y - dy }, this.zoom()));
  }

  protected onPointerDown(event: PointerEvent): void {
    this.drag = { x: event.clientX, y: event.clientY, moved: false };
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
  }

  protected onPointerMove(event: PointerEvent): void {
    const drag = this.drag;
    if (!drag) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    this.drag = { x: event.clientX, y: event.clientY, moved: true };
    this.pan(dx, dy);
  }

  protected onPointerUp(event: PointerEvent): void {
    if (this.drag && !this.drag.moved) {
      const rect = this.mapRef().nativeElement.getBoundingClientRect();
      this.pickAt(event.clientX - rect.left, event.clientY - rect.top);
    }
    this.drag = null;
  }

  /** La rueda sola desplaza la página; con Ctrl (o el gesto del panel táctil) acerca el mapa. */
  protected onWheel(event: WheelEvent): void {
    if (!event.ctrlKey) return;
    event.preventDefault();
    this.changeZoom(event.deltaY < 0 ? 1 : -1);
  }

  protected onKeydown(event: KeyboardEvent): void {
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [60, 0],
      ArrowRight: [-60, 0],
      ArrowUp: [0, 60],
      ArrowDown: [0, -60],
    };
    if (moves[event.key]) this.pan(...moves[event.key]);
    else if (event.key === 'Enter') this.pickAt(this.size().width / 2, this.size().height / 2);
    else if (event.key === '+') this.changeZoom(1);
    else if (event.key === '-') this.changeZoom(-1);
    else return;
    event.preventDefault();
  }

  protected search(event: Event): void {
    // El selector puede estar dentro de un formulario: Enter busca, no lo envía.
    event.preventDefault();
    const q = this.query().trim();
    if (!q || this.busy()) return;
    this.busy.set(true);
    this.message.set(null);
    this.results.set([]);
    this.api
      .get<SearchResult[]>(SEARCH, { params: { q, format: 'jsonv2', limit: 5 }, silentError: true })
      .subscribe({
        next: (results) => {
          this.busy.set(false);
          this.results.set(results);
          if (!results.length) this.message.set('No encontramos ese lugar. Prueba con la ciudad o marca el mapa.');
        },
        error: () => {
          this.busy.set(false);
          this.message.set('No se pudo buscar. Marca el punto directamente en el mapa.');
        },
      });
  }

  protected choose(result: SearchResult): void {
    this.results.set([]);
    this.value.set({ latitude: Number(result.lat), longitude: Number(result.lon) });
  }

  protected useMyLocation(): void {
    this.message.set(null);
    currentPosition().subscribe({
      next: ({ latitude, longitude }) => this.value.set({ latitude, longitude }),
      error: () => this.message.set('No se pudo obtener tu ubicación. Marca el punto en el mapa.'),
    });
  }
}
