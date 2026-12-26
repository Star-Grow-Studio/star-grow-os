import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiService } from '@core/http/api.service';

import { PublicRequestsService } from './public-requests.service';

describe('PublicRequestsService', () => {
  const api = { get: vi.fn(), post: vi.fn(), resolve: (path: string) => `http://api${path}` };
  let service: PublicRequestsService;

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({ providers: [{ provide: ApiService, useValue: api }] });
    service = TestBed.inject(PublicRequestsService);
  });

  it('consulta el portal sin enviar sesión ni tenant', () => {
    api.get.mockReturnValue(of({ projectName: 'Torre', categories: [] }));
    service.getPortalConfig('torre-1').subscribe();
    expect(api.get).toHaveBeenCalledWith(
      '/public/portals/torre-1',
      expect.objectContaining({ skipAuth: true, skipTenant: true }),
    );
  });

  it('envía la observación con sus fotos', () => {
    api.post.mockReturnValue(of({ id: 'a1' }));
    const photo = new File(['x'], 'fuga.png', { type: 'image/png' });
    service.sendObservation('tok', 'Sigue goteando', [photo]).subscribe();

    const [path, body] = api.post.mock.calls[0];
    expect(path).toBe('/public/tracking/tok/observations');
    expect(body.get('content')).toBe('Sigue goteando');
    expect(body.getAll('files')).toHaveLength(1);
  });

  it('prepara el seguimiento con la categoría y los adjuntos', () => {
    api.get.mockReturnValue(
      of({ request: { category: 'maintenance', attachments: [{ url: 'files/a' }] }, publicActivities: [] }),
    );
    service.getTrackingData(' NOV-1 ').subscribe((data) => {
      expect(data.request.categoryLabel).toBeTruthy();
      expect(data.request.attachments[0].url).toBe('http://api/files/a');
    });
    expect(api.get.mock.calls[0][0]).toBe('/public/tracking/NOV-1');
  });
});
