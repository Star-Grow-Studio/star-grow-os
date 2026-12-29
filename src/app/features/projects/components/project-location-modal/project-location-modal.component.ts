import { ChangeDetectionStrategy, Component, OnInit, inject, input, output, signal } from '@angular/core';

import { ApiService } from '@core/http/api.service';
import { SelectComponent } from '@shared/components/select/select.component';
import { ButtonComponent } from '@shared/components/button/button.component';
import { LocationPickerComponent } from '@shared/components/location-picker/location-picker.component';
import type { GeoPoint } from '@shared/components/location-picker/map-math';

import { DEFAULT_RADIUS_METERS, RADIUS_OPTIONS } from '../../models/project.rules';
import { trackChanges } from '@shared/utils/unsaved-changes';

interface Location {
  readonly latitude: number | null;
  readonly longitude: number | null;
  readonly radiusMeters: number;
}

/** Centro y radio del perímetro del proyecto. Se crea al abrir y se destruye al cerrar. */
@Component({
  selector: 'sg-project-location-modal',
  standalone: true,
  imports: [ButtonComponent, LocationPickerComponent, SelectComponent],
  templateUrl: './project-location-modal.component.html',
  styleUrls: ['../../../assignments/pages/assignments.scss', './project-location-modal.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closeModal.emit()' },
})
export class ProjectLocationModalComponent implements OnInit {
  protected readonly radiusOptions = RADIUS_OPTIONS;
  private readonly api = inject(ApiService);

  readonly projectId = input.required<string>();
  readonly closeModal = output<void>();
  readonly saved = output<void>();

  protected readonly point = signal<GeoPoint | null>(null);
  protected readonly radius = signal(DEFAULT_RADIUS_METERS);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  private readonly changes = trackChanges(() => [this.point(), Number(this.radius())]);

  ngOnInit(): void {
    this.changes.start();
    this.api.get<Location>(this.path()).subscribe((location) => {
      this.radius.set(location.radiusMeters);
      const { latitude, longitude } = location;
      if (latitude !== null && longitude !== null) this.point.set({ latitude, longitude });
      this.changes.start();
    });
  }

  protected close(): void {
    if (!this.busy()) this.changes.leave(() => this.closeModal.emit());
  }

  protected save(): void {
    const point = this.point();
    if (!point) {
      this.error.set('Marca el lugar en el mapa.');
      return;
    }
    const { latitude, longitude } = point;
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
