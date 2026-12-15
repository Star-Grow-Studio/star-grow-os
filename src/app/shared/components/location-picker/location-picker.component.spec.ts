import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { ApiService } from '@core/http/api.service';

import { LocationPickerComponent } from './location-picker.component';
import { toPixel, toPoint } from './map-math';

describe('LocationPickerComponent', () => {
  it('convierte entre coordenadas y píxeles sin perder el punto', () => {
    const point = { latitude: 4.710989, longitude: -74.072092 };
    const back = toPoint(toPixel(point, 16), 16);
    expect(back.latitude).toBeCloseTo(point.latitude, 5);
    expect(back.longitude).toBeCloseTo(point.longitude, 5);
  });

  it('marca el punto donde se hace clic', async () => {
    TestBed.configureTestingModule({ providers: [{ provide: ApiService, useValue: {} }] });
    const fixture = TestBed.createComponent(LocationPickerComponent);
    const start = { latitude: 4.710989, longitude: -74.072092 };
    fixture.componentRef.setInput('value', start);
    await fixture.whenStable();

    // El centro de la vista es el punto recibido; a la derecha queda al oriente.
    fixture.componentInstance.pickAt(400, 144);

    const picked = fixture.componentInstance.value()!;
    expect(picked.latitude).toBeCloseTo(start.latitude, 4);
    expect(picked.longitude).toBeGreaterThan(start.longitude);
  });
});
