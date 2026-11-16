import { describe, it, expect, beforeEach } from 'vitest';
import { PublicRequestsService } from './public-requests.service';
import { RequestsService } from './requests.service';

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

describe('PublicRequestsService', () => {
  let publicService: PublicRequestsService;
  let requestsService: RequestsService;

  beforeEach(() => {
    requestsService = new RequestsService(new MockStorageService() as any, new MockNotificationService() as any, null, null);
    publicService = new PublicRequestsService(requestsService);
  });

  it('debe obtener la configuración del portal público por slug independiente', () => {
    const config1 = publicService.getPortalConfig('nuvoli-53');
    expect(config1).not.toBeNull();
    expect(config1?.projectName).toBe('Conjunto Residencial Nuvolí 53');
    expect(config1?.isEnabled).toBe(true);
    expect(config1?.isReceptionEnabled).toBe(true);

    const config2 = publicService.getPortalConfig('portal-del-prado');
    expect(config2).not.toBeNull();
    expect(config2?.projectName).toBe('CC Portal Del Prado');
    expect(config2?.isReceptionEnabled).toBe(false);

    const config3 = publicService.getPortalConfig('torre-empresarial');
    expect(config3).not.toBeNull();
    expect(config3?.projectName).toBe('Torre Empresarial');

    const config4 = publicService.getPortalConfig('amira-de-la-rosa');
    expect(config4).not.toBeNull();
    expect(config4?.isEnabled).toBe(false);
  });

  it('debe rechazar la radicación si el portal del proyecto está completamente deshabilitado', async () => {
    const res = await publicService.submitRequest('amira-de-la-rosa', {
      requesterName: 'Juan Pérez',
      requesterPhone: '3001234567',
      spaceLocation: 'Platea Principal',
      category: 'maintenance',
      description: 'Prueba en portal deshabilitado',
    });

    expect(res.success).toBe(false);
    expect(res.error).toContain('deshabilitado');
  });

  it('debe rechazar la radicación si la recepción de solicitudes está en pausa para ese proyecto', async () => {
    const res = await publicService.submitRequest('portal-del-prado', {
      requesterName: 'Locatario 101',
      requesterPhone: '3001234567',
      spaceLocation: 'Local 101',
      category: 'maintenance',
      description: 'Prueba en recepción pausada',
    });

    expect(res.success).toBe(false);
    expect(res.error).toContain('pausada');
  });

  it('debe rechazar la radicación si la categoría está desactivada para ese proyecto específico', async () => {
    // En torre-empresarial, la categoría 'cleaning' está deshabilitada
    const res = await publicService.submitRequest('torre-empresarial', {
      requesterName: 'Oficina 502',
      requesterEmail: 'oficina502@torre.com',
      spaceLocation: 'Piso 5',
      category: 'cleaning',
      description: 'Prueba con categoría inactiva',
    });

    expect(res.success).toBe(false);
    expect(res.error).toContain('no se encuentra habilitada');
  });

  it('debe validar campos obligatorios antes de enviar la solicitud', async () => {
    const resWithoutName = await publicService.submitRequest('nuvoli-53', {
      requesterName: '',
      spaceLocation: 'Local 1',
      category: 'maintenance',
      description: 'Sin nombre',
    });
    expect(resWithoutName.success).toBe(false);

    const resWithoutContact = await publicService.submitRequest('nuvoli-53', {
      requesterName: 'Ana Gomez',
      spaceLocation: 'Local 1',
      category: 'maintenance',
      description: 'Sin contacto',
    });
    expect(resWithoutContact.success).toBe(false);
  });

  it('debe radicar una solicitud válida y asociarla estrictamente al proyecto correspondiente', async () => {
    const res = await publicService.submitRequest('nuvoli-53', {
      requesterName: 'Roberto Gómez',
      requesterEmail: 'roberto@empresa.com',
      spaceLocation: 'Oficina 305',
      category: 'maintenance',
      description: 'Falla en tomacorriente principal',
    });

    expect(res.success).toBe(true);
    expect(res.radicado).toMatch(/^NOV-1041-\d{2}$/);
    expect(res.trackingToken).toBeDefined();

    const found = requestsService.getRequestByRadicado(res.radicado!);
    expect(found).not.toBeNull();
    expect(found?.requesterName).toBe('Roberto Gómez');
    expect(found?.projectId).toBe('p-1');
    expect(found?.projectName).toBe('Conjunto Residencial Nuvolí 53');
  });

  it('AISLAMIENTO DE SEGURIDAD: el seguimiento público NUNCA debe exponer notas internas', () => {
    const tracking = publicService.getTrackingData('trk-mduarte-789a');
    expect(tracking).not.toBeNull();

    const activities = tracking!.publicActivities;
    const hasInternalNote = activities.some((a) => a.type === 'internal_note');
    expect(hasInternalNote).toBe(false);

    const hasPublicResponse = activities.some((a) => a.type === 'public_response');
    expect(hasPublicResponse).toBe(true);
  });

  it('REQUERIMIENTO 3.4: debe generar código OTP y consultar solicitudes por correo filtrando por proyecto', async () => {
    const email = 'mariana.duarte@gmail.com';

    // 1. Solicitar código de verificación para Nuvolí 53
    const codeRes = await publicService.requestVerificationCode('nuvoli-53', 'email', email);
    expect(codeRes.success).toBe(true);
    expect(codeRes.simulatedCode).toHaveLength(6);

    // 2. Verificar código y consultar
    const lookupRes = await publicService.verifyAndLookupRequests(
      'nuvoli-53',
      'email',
      email,
      codeRes.simulatedCode!
    );

    expect(lookupRes.success).toBe(true);
    expect(lookupRes.requests).toBeDefined();
    expect(lookupRes.requests!.length).toBeGreaterThanOrEqual(1);

    // Todas las solicitudes devueltas deben pertenecer a Nuvolí 53 y al correo consultado
    for (const req of lookupRes.requests!) {
      expect(req.projectId).toBe('p-1');
      expect(req.radicado).toBeDefined();
      expect(req.privateTrackingToken).toBeDefined();
    }
  });

  it('REQUERIMIENTO 3.4: debe rechazar consulta con código erróneo', async () => {
    const email = 'mariana.duarte@gmail.com';
    await publicService.requestVerificationCode('nuvoli-53', 'email', email);

    const failRes = await publicService.verifyAndLookupRequests(
      'nuvoli-53',
      'email',
      email,
      '999999' // Código incorrecto
    );

    expect(failRes.success).toBe(false);
    expect(failRes.error).toContain('incorrecto');
  });

  it('REQUERIMIENTO 3.4 AISLAMIENTO ENTRE PROYECTOS: no debe mostrar solicitudes de otro proyecto', async () => {
    // Mariana Duarte tiene solicitud en p-1 (Nuvolí 53)
    // Al consultar en Torre Empresarial (p-3) con el mismo correo, no debe ver las solicitudes de Nuvolí 53
    const email = 'mariana.duarte@gmail.com';
    const codeRes = await publicService.requestVerificationCode('torre-empresarial', 'email', email);
    expect(codeRes.success).toBe(true);

    const lookupRes = await publicService.verifyAndLookupRequests(
      'torre-empresarial',
      'email',
      email,
      codeRes.simulatedCode!
    );

    expect(lookupRes.success).toBe(true);
    // En Torre Empresarial, Mariana no tiene solicitudes
    expect(lookupRes.requests!.length).toBe(0);
  });
});