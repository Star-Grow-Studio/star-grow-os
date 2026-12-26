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

import { IconComponent } from '@shared/components/icon/icon.component';
import { currentPosition } from '@shared/utils/position.util';

import { TILE_SIZE, metersPerPixel, toPixel, toPoint, type GeoPoint } from './map-math';
import { describePoint, searchPlaces, type Place } from './place-search';

const TILES = 'https://tile.openstreetmap.org';
/** Vista inicial cuando aún no hay punto: Colombia. */
const DEFAULT_CENTER: GeoPoint = { latitude: 4.65, longitude: -74.1 };
const DEFAULT_ZOOM = 6;
const PLACE_ZOOM = 16;
const MIN_ZOOM = 3;
const MAX_ZOOM = 19;
/** Movimiento a partir del cual es un arrastre y no un clic. */
const DRAG_THRESHOLD = 4;
/** Espera tras la última tecla antes de buscar, y largo mínimo del texto. */
const SEARCH_DELAY = 300;
const MIN_QUERY = 3;
/** Espera antes de pedir la dirección del punto marcado (al arrastrar o hacer clics seguidos). */
const DESCRIBE_DELAY = 600;

type LocateState = 'idle' | 'locating' | 'located';

/** Mapa para elegir un punto: clic para marcar, arrastre para moverse y búsqueda por dirección. */
@Component({
  selector: 'sg-location-picker',
  imports: [IconComponent],
  templateUrl: './location-picker.component.html',
  styleUrl: './location-picker.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LocationPickerComponent {
  private readonly mapRef = viewChild.required<ElementRef<HTMLElement>>('map');

  readonly value = model<GeoPoint | null>(null);
  /** Radio permitido en metros; se dibuja alrededor del punto. */
  readonly radius = input(0);

  protected readonly center = signal<GeoPoint>(DEFAULT_CENTER);
  protected readonly zoom = signal(DEFAULT_ZOOM);
  private readonly size = signal({ width: 600, height: 288 });

  protected readonly query = signal('');
  protected readonly results = signal<readonly Place[]>([]);
  /** Lista de sugerencias abierta y opción resaltada con el teclado. */
  protected readonly open = signal(false);
  protected readonly activeIndex = signal(-1);
  protected readonly searching = signal(false);
  protected readonly message = signal<string | null>(null);
  protected readonly listboxId = `picker-results-${Math.random().toString(36).slice(2, 8)}`;

  /** Dirección legible del punto marcado. */
  protected readonly address = signal<string | null>(null);
  protected readonly locate = signal<LocateState>('idle');
  /** Precisión del GPS en metros, cuando el punto viene de «Mi ubicación». */
  protected readonly accuracy = signal<number | null>(null);

  private searchTimer?: ReturnType<typeof setTimeout>;
  private searchAbort?: AbortController;
  private describeTimer?: ReturnType<typeof setTimeout>;
  private describeAbort?: AbortController;
  /** Punto que vino del GPS: mientras siga marcado, el botón aparece activo. */
  private located: GeoPoint | null = null;
  /** Acercamiento pedido por el lugar elegido (una ciudad no se ve a nivel de calle). */
  private placeZoom: number | null = null;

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
      untracked(() => {
        const zoom = this.placeZoom;
        this.placeZoom = null;
        this.zoom.update((current) => zoom ?? Math.max(current, PLACE_ZOOM));
      });
    });

    // Dirección del punto marcado y estado del botón «Mi ubicación».
    effect(() => {
      const point = this.value();
      untracked(() => {
        if (point !== this.located && this.locate() === 'located') {
          this.locate.set('idle');
          this.accuracy.set(null);
        }
        this.describe(point);
      });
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
    destroyRef.onDestroy(() => {
      clearTimeout(this.searchTimer);
      clearTimeout(this.describeTimer);
      this.searchAbort?.abort();
      this.describeAbort?.abort();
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

  // --- Búsqueda mientras se escribe ------------------------------------------

  protected onQueryInput(text: string): void {
    this.query.set(text);
    this.message.set(null);
    clearTimeout(this.searchTimer);
    if (text.trim().length < MIN_QUERY) {
      this.searchAbort?.abort();
      this.results.set([]);
      this.open.set(false);
      this.searching.set(false);
      return;
    }
    this.searching.set(true);
    this.searchTimer = setTimeout(() => void this.runSearch(text.trim()), SEARCH_DELAY);
  }

  private async runSearch(text: string): Promise<void> {
    this.searchAbort?.abort();
    const abort = (this.searchAbort = new AbortController());
    this.searching.set(true);
    try {
      const places = await searchPlaces(text, this.center(), this.zoom(), abort.signal);
      if (abort.signal.aborted) return;
      this.results.set(places);
      this.activeIndex.set(places.length ? 0 : -1);
      this.open.set(true);
    } catch {
      if (abort.signal.aborted) return;
      this.results.set([]);
      this.open.set(false);
      this.message.set('No se pudo buscar en este momento. Marca el punto directamente en el mapa.');
    } finally {
      if (!abort.signal.aborted) this.searching.set(false);
    }
  }

  protected onQueryKeydown(event: KeyboardEvent): void {
    const count = this.results().length;
    switch (event.key) {
      case 'ArrowDown':
        if (!count) return;
        this.open.set(true);
        this.activeIndex.update((index) => (index + 1) % count);
        break;
      case 'ArrowUp':
        if (!count) return;
        this.open.set(true);
        this.activeIndex.update((index) => (index <= 0 ? count - 1 : index - 1));
        break;
      case 'Enter': {
        // El selector puede estar dentro de un formulario: Enter elige, no lo envía.
        event.preventDefault();
        const place = this.results()[this.activeIndex()] ?? this.results()[0];
        if (place && this.open()) this.choose(place);
        else if (this.query().trim().length >= MIN_QUERY) void this.runSearch(this.query().trim());
        return;
      }
      case 'Escape':
        if (!this.open()) return;
        this.open.set(false);
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  protected onQueryFocus(): void {
    if (this.results().length) this.open.set(true);
  }

  /** Cierra la lista al salir del buscador (después de que un clic en una opción se procese). */
  protected onQueryBlur(): void {
    setTimeout(() => this.open.set(false), 150);
  }

  protected clearQuery(input: HTMLInputElement): void {
    clearTimeout(this.searchTimer);
    this.searchAbort?.abort();
    this.query.set('');
    this.results.set([]);
    this.open.set(false);
    this.searching.set(false);
    this.message.set(null);
    input.focus();
  }

  protected choose(place: Place): void {
    this.open.set(false);
    this.query.set(place.title);
    this.placeZoom = place.zoom;
    this.value.set(place.point);
  }

  /** Dirección del punto, pedida con calma para no consultar en cada clic. */
  private describe(point: GeoPoint | null): void {
    clearTimeout(this.describeTimer);
    this.describeAbort?.abort();
    this.address.set(null);
    if (!point) return;
    this.describeTimer = setTimeout(async () => {
      const abort = (this.describeAbort = new AbortController());
      try {
        const address = await describePoint(point, abort.signal);
        if (!abort.signal.aborted) this.address.set(address);
      } catch {
        // Sin dirección se muestran las coordenadas, que es suficiente.
      }
    }, DESCRIBE_DELAY);
  }

  // --- Mi ubicación -----------------------------------------------------------

  protected useMyLocation(): void {
    if (this.locate() === 'locating') return;
    this.message.set(null);
    this.locate.set('locating');
    currentPosition().subscribe({
      next: ({ latitude, longitude, accuracy }) => {
        this.located = { latitude, longitude };
        this.placeZoom = accuracy > 500 ? 14 : 17;
        this.value.set(this.located);
        this.accuracy.set(Math.round(accuracy));
        this.locate.set('located');
      },
      error: (error: { userMessage?: string }) => {
        this.locate.set('idle');
        this.message.set(error.userMessage ?? 'No se pudo obtener tu ubicación. Marca el punto en el mapa.');
      },
    });
  }
}
