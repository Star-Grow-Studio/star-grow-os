import '@angular/compiler';
import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SplashService } from '@core/loading/services/splash.service';

describe('SplashService', () => {
  let service: SplashService;
  let doc: Document;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({});
    service = TestBed.inject(SplashService);
    doc = TestBed.inject(DOCUMENT);
  });

  afterEach(() => {
    doc.getElementById('sg-boot-splash')?.remove();
    vi.useRealTimers();
  });

  it('muestra y oculta el splash con mensaje contextual', () => {
    expect(service.visible()).toBe(false);

    service.show('Cerrando sesión…', 'Limpiando sesión');
    expect(service.visible()).toBe(true);
    expect(service.message()).toBe('Cerrando sesión…');
    expect(service.subtitle()).toBe('Limpiando sesión');

    service.hideAfter(400);
    expect(service.visible()).toBe(true);

    vi.advanceTimersByTime(400);
    expect(service.visible()).toBe(false);
  });

  it('retira #sg-boot-splash suavemente al completar el arranque', () => {
    const bootEl = doc.createElement('div');
    bootEl.id = 'sg-boot-splash';
    doc.body.appendChild(bootEl);

    service.completeBoot();
    expect(bootEl.classList.contains('sg-boot-splash--hidden')).toBe(true);
    expect(doc.getElementById('sg-boot-splash')).toBeTruthy();

    vi.advanceTimersByTime(300);
    expect(doc.getElementById('sg-boot-splash')).toBeNull();
  });
});
