import { ChangeDetectionStrategy, Component, OnInit, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ApiService } from '@core/http/api.service';

interface Location {
  readonly latitude: number | null;
  readonly longitude: number | null;
  readonly radiusMeters: number;
}

/** Centro y radio del perímetro del proyecto. Se crea al abrir y se destruye al cerrar. */
@Component({
  selector: 'sg-project-location-modal',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './project-location-modal.component.html',
  styleUrls: ['../../../assignments/pages/assignments.scss', './project-location-modal.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closeModal.emit()' },
})
export class ProjectLocationModalComponent implements OnInit {
  private readonly api = inject(ApiService);

  readonly projectId = input.required<string>();
  readonly closeModal = output<void>();
  readonly saved = output<void>();

  /** "latitud, longitud", tal como se copia de un mapa. */
  protected readonly coordinates = signal('');
  protected readonly radius = signal(150);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.api.get<Location>(this.path()).subscribe((location) => {
      this.radius.set(location.radiusMeters);
      if (location.latitude !== null) this.coordinates.set(`${location.latitude}, ${location.longitude}`);
    });
  }

  protected useMyLocation(): void {
    this.error.set(null);
    navigator.geolocation?.getCurrentPosition(
      ({ coords }) => this.coordinates.set(`${coords.latitude.toFixed(6)}, ${coords.longitude.toFixed(6)}`),
      () => this.error.set('No se pudo obtener tu ubicación. Escribe las coordenadas.'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  protected save(): void {
    const match = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/.exec(this.coordinates());
    const [latitude, longitude] = match ? [Number(match[1]), Number(match[2])] : [NaN, NaN];
    if (!(Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180)) {
      this.error.set('Escribe las coordenadas como: 4.710989, -74.072092');
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    this.api
      .put(this.path(), { latitude, longitude, radiusMeters: Number(this.radius()) }, { silentError: true })
      .subscribe({
        next: () => this.saved.emit(),
        error: (error: { userMessage?: string }) => {
          this.busy.set(false);
          this.error.set(error.userMessage ?? 'No se pudo guardar la ubicación.');
        },
      });
  }

  private path(): string {
    return `/projects/${encodeURIComponent(this.projectId())}/location`;
  }
}
