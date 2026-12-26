import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TenantGateway } from '@core/tenant/services/tenant-gateway';
import { ThemeService } from '@core/theme/services/theme.service';

import { PublicBrandService } from './public-brand.service';

describe('PublicBrandService', () => {
  const branding = { logoUrl: 'logo.png', colors: { primary: '#0284C7' } };
  const gateway = { loadConfig: vi.fn() };
  const theme = { applyBranding: vi.fn() };
  let service: PublicBrandService;

  beforeEach(() => {
    vi.clearAllMocks();
    gateway.loadConfig.mockReturnValue(of({ tenant: { name: 'Opera' }, branding }));
    TestBed.configureTestingModule({
      providers: [
        { provide: TenantGateway, useValue: gateway },
        { provide: ThemeService, useValue: theme },
      ],
    });
    service = TestBed.inject(PublicBrandService);
  });

  it('aplica la marca de la empresa una sola vez y sin recordarla', () => {
    service.apply('opera');
    service.apply('opera');

    expect(gateway.loadConfig).toHaveBeenCalledTimes(1);
    expect(theme.applyBranding).toHaveBeenCalledWith(branding, { remember: false });
    expect(service.name()).toBe('Opera');
    expect(service.logoUrl()).toBe('logo.png');
  });

  it('si falla no rompe la página y lo reintenta después', () => {
    gateway.loadConfig.mockReturnValueOnce(throwError(() => new Error('sin red')));
    service.apply('opera');
    expect(theme.applyBranding).not.toHaveBeenCalled();

    service.apply('opera');
    expect(theme.applyBranding).toHaveBeenCalledTimes(1);
  });
});
