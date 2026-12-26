import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PublicBrandService } from '../../services/public-brand.service';
import { PublicRequestsService } from '../../services/public-requests.service';
import { PublicPortalPage } from './public-portal.page';

describe('PublicPortalPage', () => {
  const service = {
    getPortalConfig: vi.fn(() =>
      of({ projectName: 'Torre', tenantSlug: 'demo', isReceptionEnabled: true, categories: [{ id: 'cleaning', label: 'Aseo', isEnabled: true }] }),
    ),
    submitRequest: vi.fn((_slug: string, _body: FormData) => of({ radicado: 'NOV-1', trackingToken: 't' })),
    requestVerificationCode: vi.fn(() => of({ message: 'enviado' })),
    verifyAndLookupRequests: vi.fn(() => of([])),
  };
  const brand = { apply: vi.fn() };
  let page: PublicPortalPage;

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: PublicRequestsService, useValue: service },
        { provide: PublicBrandService, useValue: brand },
        { provide: Router, useValue: { navigate: vi.fn() } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 'torre-1' } } } },
      ],
    });
    page = TestBed.runInInjectionContext(() => new PublicPortalPage());
  });

  it('carga el portal y preselecciona una categoría disponible', () => {
    expect(service.getPortalConfig).toHaveBeenCalledWith('torre-1');
    expect(page.category()).toBe('cleaning');
    expect(brand.apply).toHaveBeenCalledWith('demo');
    expect(page.categoryOptions()).toEqual([{ value: 'cleaning', label: 'Aseo' }]);
  });

  it('exige un medio de contacto y luego radica', () => {
    page.requesterName.set('Ana');
    page.spaceLocation.set('101');
    page.description.set('Fuga de agua');
    page.onSubmit();
    expect(service.submitRequest).not.toHaveBeenCalled();

    page.requesterPhone.set('3001234567');
    page.onSubmit();
    expect(service.submitRequest.mock.calls[0][1].get('requesterPhone')).toBe('3001234567');
    expect(page.generatedRadicado()).toBe('NOV-1');
    expect(page.formViewMode()).toBe('success');
  });

  it('consulta por correo y explica que por teléfono aún no se puede', () => {
    page.setLookupContactType('phone');
    page.lookupContactValue.set('3001234567');
    page.onRequestVerificationCode();
    expect(page.lookupError()).toContain('teléfono');
    expect(service.requestVerificationCode).not.toHaveBeenCalled();

    page.setLookupContactType('email');
    page.lookupContactValue.set('ana@correo.co');
    page.onRequestVerificationCode();
    expect(page.lookupStep()).toBe('otp');
    page.lookupOtpCode.set('123456');
    page.onVerifyAndLookup();
    expect(page.lookupStep()).toBe('results');
  });
});
