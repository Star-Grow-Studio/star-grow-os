import '@angular/compiler';
import { DOCUMENT } from '@angular/common';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { BackendTenantSummary } from '@core/auth/models/session.model';
import { SessionService } from '@core/auth/services/session.service';
import { SplashService } from '@core/loading/services/splash.service';

describe('SplashService', () => {
  let service: SplashService;
  let doc: Document;
  const tenant = signal<BackendTenantSummary | null>(null);

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [{ provide: SessionService, useValue: { backendTenant: tenant } }],
    });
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

  it('conserva la empresa aunque la sesión se cierre mientras se muestra', () => {
    const company = { id: '1', name: 'Nuvoli', slug: 'nuvoli', logoUrl: 'data:image/png;base64,A' };
    tenant.set(company);
    service.show('Cerrando sesión…');
    tenant.set(null);
    expect(service.company()).toEqual(company);

    service.show();
    expect(service.company()).toBeNull();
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
