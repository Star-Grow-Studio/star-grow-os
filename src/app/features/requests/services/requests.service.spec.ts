import { describe, it, expect, beforeEach } from 'vitest';
import { RequestsService } from './requests.service';
import { StorageService } from '@core/storage';
import { NotificationService } from '@core/notifications/services/notification.service';
import { AssignmentBridgeService, type CreateAssignmentBridgeDto, type CreatedAssignmentResult } from '@core/assignments-bridge/assignment-bridge.service';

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

class MockAssignmentBridgeService extends AssignmentBridgeService {
  createFromBridge(dto: CreateAssignmentBridgeDto): CreatedAssignmentResult {
    return { id: 'asg-test-100', code: 'A-299' };
  }
}

describe('RequestsService', () => {
  let service: RequestsService;
  let storage: MockStorageService;
  let notifications: MockNotificationService;
  let bridge: MockAssignmentBridgeService;

  beforeEach(() => {
    storage = new MockStorageService();
    notifications = new MockNotificationService();
    bridge = new MockAssignmentBridgeService();

    service = new RequestsService(storage as any, notifications as any, null, bridge as any);
  });

  it('debe inicializar con las solicitudes semilla por defecto', () => {
    const list = service.requests();
    expect(list.length).toBeGreaterThanOrEqual(5);
    expect(list[0].radicado).toBe('NOV-1042-01');
  });

  it('debe calcular correctamente los KPIs operacionales', () => {
    const kpis = service.kpis();
    expect(kpis.total).toBe(service.requests().length);
    expect(kpis.pendingValidation).toBeGreaterThanOrEqual(1);
  });

  it('debe filtrar solicitudes por término de búsqueda', () => {
    const filtered = service.getRequests({ search: 'Mariana' });
    expect(filtered.length).toBe(1);
    expect(filtered[0].requesterName).toBe('Mariana Duarte');
  });

  it('debe filtrar por estado específico', () => {
    const filtered = service.getRequests({ status: 'RESOLVED' });
    expect(filtered.every((r) => r.status === 'RESOLVED')).toBe(true);
  });

  it('debe asignar un colaborador y registrar el evento en actividades', () => {
    const req = service.requests()[0];
    const ok = service.assignEmployee(req.id, {
      employeeId: 'collab-1',
      employeeName: 'Carlos Pérez',
    });

    expect(ok).toBe(true);
    const updated = service.getRequestById(req.id);
    expect(updated?.assignedEmployeeId).toBe('collab-1');
    expect(updated?.assignedEmployeeName).toBe('Carlos Pérez');
    expect(updated?.activities[0].type).toBe('assignment_change');
  });

  it('debe actualizar el estado con motivo de rechazo cuando se rechaza', () => {
    const req = service.requests()[1];
    const ok = service.changeStatus(req.id, {
      newStatus: 'REJECTED',
      rejectionReason: 'Área fuera de cobertura',
    });

    expect(ok).toBe(true);
    const updated = service.getRequestById(req.id);
    expect(updated?.status).toBe('REJECTED');
    expect(updated?.rejectionReason).toBe('Área fuera de cobertura');
  });

  it('debe permitir añadir notas internas y respuestas públicas', () => {
    const req = service.requests()[0];
    const initialCount = req.activities.length;

    service.addActivity(req.id, {
      type: 'public_response',
      content: 'Respuesta de prueba visible para el reportante.',
    });

    service.addActivity(req.id, {
      type: 'internal_note',
      content: 'Nota interna privada.',
    });

    const updated = service.getRequestById(req.id);
    expect(updated?.activities.length).toBe(initialCount + 2);
    expect(updated?.activities[0].type).toBe('internal_note');
    expect(updated?.activities[1].type).toBe('public_response');
  });

  it('debe convertir una solicitud en asignación operativa e impedir duplicados', () => {
    const req = service.requests()[1]; // req-2 no tiene asignación vinculada
    expect(req.associatedAssignmentId).toBeUndefined();

    const result = service.convertToAssignment(req.id, {
      collaboratorId: 'collab-1',
      title: 'Reparación de portón',
      estimatedMinutes: 45,
    });

    expect(result).not.toBeNull();
    expect(result?.assignmentCode).toBe('A-299');

    const updated = service.getRequestById(req.id);
    expect(updated?.associatedAssignmentId).toBe('asg-test-100');
    expect(updated?.associatedAssignmentCode).toBe('A-299');

    // Intentar convertir nuevamente debe ser rechazado
    const duplicateAttempt = service.convertToAssignment(req.id, {
      collaboratorId: 'collab-2',
      title: 'Reparación duplicada',
    });

    expect(duplicateAttempt).toBeNull();
  });

  it('debe actualizar la configuración del portal del proyecto', () => {
    const ok = service.updatePortalConfig('p-1', { isEnabled: false });
    expect(ok).toBe(true);

    const cfg = service.getPortalConfig('p-1');
    expect(cfg?.isEnabled).toBe(false);
  });
});
