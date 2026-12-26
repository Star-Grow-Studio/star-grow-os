import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { EMPTY, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PublicBrandService } from '../../services/public-brand.service';
import { PublicRequestsService } from '../../services/public-requests.service';
import { PublicTrackingPage } from './public-tracking.page';

const activity = (id: string, type: string, replyTo: string | null = null) => ({
  id,
  type,
  replyTo,
  content: `texto ${id}`,
  authorName: type === 'client_observation' ? 'Mariana' : 'Equipo Demo',
  createdAt: '2026-12-26T10:00:00Z',
  attachments: [],
});

const tracking = {
  tenantSlug: 'demo',
  canObserve: true,
  progress: null,
  request: {
    radicado: 'NOV-1',
    status: 'ASSIGNED',
    category: 'maintenance',
    projectName: 'Torre',
    spaceLocation: '101',
    description: 'Fuga',
    createdAt: '2026-12-26T09:00:00Z',
    attachments: [],
  },
  // Como las entrega la API: la más reciente primero.
  publicActivities: [
    activity('r2', 'public_response', 'o1'),
    activity('r1', 'public_response', 'o1'),
    activity('o1', 'client_observation'),
    activity('p1', 'public_response'),
  ],
};

describe('PublicTrackingPage', () => {
  const service = {
    changes: vi.fn(() => EMPTY),
    getTrackingData: vi.fn(() => of(tracking)),
    sendObservation: vi.fn(),
  };

  const render = () => {
    const fixture = TestBed.createComponent(PublicTrackingPage);
    fixture.componentRef.setInput('token', 'tok');
    fixture.detectChanges();
    return fixture;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: PublicRequestsService, useValue: service },
        {
          provide: PublicBrandService,
          useValue: { apply: vi.fn(), name: () => 'Demo', logoUrl: () => null },
        },
        { provide: Router, useValue: { navigate: vi.fn() } },
      ],
    });
  });

  it('muestra las respuestas dentro de la observación que contestan y en orden', () => {
    const host: HTMLElement = render().nativeElement;

    expect(host.querySelectorAll('.activity-post')).toHaveLength(2);
    const replies = host.querySelectorAll('.activity-post--client .reply .post-text');
    expect([...replies].map((r) => r.textContent)).toEqual(['texto r1', 'texto r2']);
  });

  it('conserva lo escrito si el envío falla y lo limpia cuando sale bien', () => {
    const page = render().componentInstance;
    page.observation.set('Sigue goteando');

    service.sendObservation.mockReturnValue(throwError(() => ({ userMessage: 'Sin conexión' })));
    page.sendObservation();
    expect(page.sendError()).toBe('Sin conexión');
    expect(page.observation()).toBe('Sigue goteando');

    service.sendObservation.mockReturnValue(of({ id: 'o2' }));
    page.sendObservation();
    expect(service.sendObservation).toHaveBeenLastCalledWith('tok', 'Sigue goteando', []);
    expect(page.observation()).toBe('');
    expect(page.sent()).toBe(true);
  });
});
