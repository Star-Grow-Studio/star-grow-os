import '@angular/compiler';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NotificationService } from '@core/notifications/services/notification.service';

import type { TenantSummary } from '../models/tenant-summary.model';
import { TenantWizardService } from './tenant-wizard.service';
import { TenantsApi } from './tenants-api';

function makeTenant(): TenantSummary {
  return {
    id: 'ten-1',
    slug: 'holnex',
    name: 'Holnex',
    legalName: 'Holnex SAS',
    contactEmail: 'admin@holnex.com',
    sector: 'servicios',
    status: 'active',
    plan: 'professional',
    domain: { subdomain: 'holnex', customDomain: 'app.holnex.com' },
    branding: {
      logoUrl: '',
      colors: {
        primary: '#6155E5',
        secondary: '#332C7C',
        accent: '#12B8CC',
        success: '#12A150',
        warning: '#D98218',
        danger: '#E23D3D',
      },
      borderRadius: '0.75rem',
      themeMode: 'light',
    },
    features: {
      projects: true,
      assignments: true,
      evidence: true,
      workers: true,
      reports: true,
      feedback: true,
      analytics: false,
      integrations: false,
      notifications: false,
    },
    limits: { users: 50, projects: 25, storageGb: 50 },
    settings: {
      locale: 'es',
      timezone: 'America/Bogota',
      currency: 'COP',
      dateFormat: 'dd/MM/yyyy',
    },
    usage: { users: 3, projects: 1, storageGb: 0 },
    createdAt: '2026-01-15T12:00:00.000Z',
  };
}

describe('TenantWizardService edit mode', () => {
  let getSpy: ReturnType<typeof vi.fn>;
  let updateSpy: ReturnType<typeof vi.fn>;
  let availabilitySpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    const initial = makeTenant();
    getSpy = vi.fn(() => of(initial));
    updateSpy = vi.fn(() => of(initial));
    availabilitySpy = vi.fn(() => of({ status: 'available' as const }));

    TestBed.configureTestingModule({
      providers: [
        TenantWizardService,
        {
          provide: TenantsApi,
          useValue: {
            get: getSpy,
            update: updateSpy,
            create: vi.fn(),
            list: vi.fn(),
            changeStatus: vi.fn(),
            checkSubdomainAvailability: availabilitySpy,
          },
        },
        {
          provide: Router,
          useValue: { navigateByUrl: vi.fn(), navigate: vi.fn() },
        },
        {
          provide: NotificationService,
          useValue: { success: vi.fn(), warning: vi.fn(), error: vi.fn() },
        },
      ],
    });
  });

  it('locks slug and subdomain as readonly/disabled and enables save only when real changes exist', async () => {
    const service = TestBed.inject(TenantWizardService);
    await service.load('holnex');

    expect(service.isEditMode()).toBe(true);
    expect(service.informationForm.controls.slug.disabled).toBe(true);
    expect(service.domainForm.controls.subdomain.disabled).toBe(true);
    expect(service.hasChanges()).toBe(false);
    expect(service.canSaveChanges()).toBe(false);

    // No debe guardar si no hay cambios reales
    await service.submit();
    expect(updateSpy).not.toHaveBeenCalled();

    // Un cambio real habilita Guardar cambios
    service.informationForm.controls.name.setValue('Holnex Latam');
    expect(service.hasChanges()).toBe(true);
    expect(service.canSaveChanges()).toBe(true);

    // Revertir al valor original vuelve a deshabilitar Guardar cambios
    service.informationForm.controls.name.setValue('Holnex');
    expect(service.hasChanges()).toBe(false);
    expect(service.canSaveChanges()).toBe(false);

    // Confirmar guardado con cambio real
    service.informationForm.controls.name.setValue('Holnex Latam');
    await service.submit();
    expect(updateSpy).toHaveBeenCalledTimes(1);
    expect(service.submitted()).toBe(true);
  });
});
