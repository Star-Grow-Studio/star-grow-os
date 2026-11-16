import '@angular/compiler';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PublicPortalPage } from './public-portal.page';
import { PublicRequestsService } from '../../services/public-requests.service';
import { RequestsService } from '../../services/requests.service';

class MockStorageService {
  private data: Record<string, unknown> = {};
  read<T>(key: string): T | null {
    return (this.data[key] as T) ?? null;
  }
  write<T>(key: string, value: T): void {
    this.data[key] = value;
  }
}

class MockNotificationService {
  success(): void {}
  error(): void {}
  warning(): void {}
}

describe('PublicPortalPage', () => {
  let page: PublicPortalPage;
  let requestsService: RequestsService;
  let publicRequestsService: PublicRequestsService;
  let mockRouter: any;
  let mockRoute: any;

  beforeEach(() => {
    requestsService = new RequestsService(new MockStorageService() as any, new MockNotificationService() as any, null, null);
    publicRequestsService = new PublicRequestsService(requestsService);
    mockRouter = {
      navigate: vi.fn(),
    };
    mockRoute = {
      snapshot: {
        paramMap: {
          get: (param: string) => (param === 'slug' ? 'nuvoli-53' : null),
        },
      },
    };

    page = new PublicPortalPage(publicRequestsService, mockRouter, mockRoute);
  });

  it('debe inicializarse con el slug de la ruta y cargar la configuración del proyecto', () => {
    expect(page.slug()).toBe('nuvoli-53');
    const config = page.config();
    expect(config).not.toBeNull();
    expect(config?.projectName).toBe('Conjunto Residencial Nuvolí 53');
    expect(config?.isEnabled).toBe(true);
  });

  it('debe mapear las categorías habilitadas a opciones de sg-select correctamente', () => {
    const options = page.categoryOptions();
    expect(options.length).toBeGreaterThan(0);
    expect(options[0]).toHaveProperty('value');
    expect(options[0]).toHaveProperty('label');
    expect(options.some((opt) => opt.value === 'maintenance')).toBe(true);
  });

  it('debe alternar entre pestañas ("create", "my_requests", "direct_radicado")', () => {
    expect(page.activeTab()).toBe('create');
    page.setTab('my_requests');
    expect(page.activeTab()).toBe('my_requests');
    page.setTab('direct_radicado');
    expect(page.activeTab()).toBe('direct_radicado');
  });

  it('debe cambiar el tipo de contacto en consulta de solicitudes ("email" / "phone")', () => {
    expect(page.lookupContactType()).toBe('email');
    page.setLookupContactType('phone');
    expect(page.lookupContactType()).toBe('phone');
    expect(page.lookupError()).toBe('');
  });

  it('debe manejar el flujo de código OTP de verificación para consulta de solicitudes', async () => {
    page.setLookupContactType('email');
    page.lookupContactValue.set('mariana.duarte@gmail.com');

    // Solicitar código de verificación
    await page.onRequestVerificationCode();
    expect(page.lookupStep()).toBe('otp');
    expect(page.simulatedOtpBanner()).not.toBeNull();

    const code = page.simulatedOtpBanner()!;
    page.lookupOtpCode.set(code);

    // Verificar código y obtener solicitudes
    await page.onVerifyAndLookup();
    expect(page.lookupStep()).toBe('results');
    expect(page.lookupResults().length).toBeGreaterThan(0);
    expect(page.lookupResults()[0].radicado).toBe('NOV-1042-01');
  });

  it('debe rechazar código OTP inválido en la consulta', async () => {
    page.setLookupContactType('email');
    page.lookupContactValue.set('mariana.duarte@gmail.com');
    await page.onRequestVerificationCode();

    page.lookupOtpCode.set('000000');
    await page.onVerifyAndLookup();

    expect(page.lookupStep()).toBe('otp');
    expect(page.lookupError()).toContain('incorrecto');
  });

  it('debe navegar al seguimiento con radicado o token directo ingresado', () => {
    page.directQueryInput.set('NOV-1042-01');
    page.consultDirectRadicado();
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/solicitudes/seguimiento', 'NOV-1042-01']);
  });

  it('debe mostrar error si el campo de radicado directo está vacío', () => {
    page.directQueryInput.set('  ');
    page.consultDirectRadicado();
    expect(page.directQueryError()).toContain('Ingresa el número de radicado');
  });

  it('debe radicar una solicitud exitosamente y cambiar el formViewMode a "success"', async () => {
    page.requesterName.set('Test Reportante');
    page.requesterEmail.set('reportante@test.com');
    page.spaceLocation.set('Local 201');
    page.category.set('cleaning');
    page.description.set('Necesitamos limpieza profunda en el corredor.');

    await page.onSubmit();

    expect(page.formViewMode()).toBe('success');
    expect(page.generatedRadicado()).toMatch(/^NOV-\d+-\d+$/);
    expect(page.generatedToken()).toBeDefined();
  });
});
