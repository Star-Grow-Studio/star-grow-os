import { TestBed } from '@angular/core/testing';
import '@angular/compiler';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { ActivatedRoute, Router } from '@angular/router';
import { AssignmentDetailPage } from './assignment-detail.page';
import { AssignmentsService } from '../../services/assignments.service';
import { UserRole } from '@core/permissions/models/role.model';

describe('AssignmentDetailPage', () => {
  let page: AssignmentDetailPage;
  let service: AssignmentsService;
  let mockRouter: Router;
  let mockRoute: ActivatedRoute;

  beforeEach(() => {
    service = new AssignmentsService();

    mockRoute = {
      snapshot: {
        paramMap: {
          get: (key: string) => (key === 'id' ? 'asg-204' : null),
        },
        queryParamMap: {
          get: () => null,
        },
      },
    } as unknown as ActivatedRoute;

    mockRouter = {
      navigate: vi.fn(),
    } as unknown as Router;

    page = TestBed.runInInjectionContext(() => new AssignmentDetailPage(service, mockRouter, mockRoute));
  });

  it('obtiene la asignación por parámetro de ruta', () => {
    const item = page.assignment();
    expect(item).toBeDefined();
    expect(item?.code).toBe('A-204');
    expect(item?.tasks.length).toBeGreaterThanOrEqual(1);
  });

  it('calcula métricas de tiempo transcurrido vs estimado (estimatedMinutes)', () => {
    const timeInfo = page.elapsedTimeInfo();
    expect(timeInfo).toBeDefined();
    expect(timeInfo?.estimatedText).toContain('240 min');
  });

  it('soporta la alternancia estricta de roles entre Empleado y Administrador', () => {
    page.toggleSimulatedRole(UserRole.EMPLOYEE);
    expect(page.isEmployee()).toBe(true);

    page.toggleSimulatedRole(UserRole.TENANT_ADMIN);
    expect(page.isEmployee()).toBe(false);
  });

  it('permite registrar tareas asociadas a la asignación', () => {
    const initialTasks = service.getAssignmentById('asg-204')!.tasks.length;
    service.addTask({
      assignmentId: 'asg-204',
      title: 'Prueba de presión con manómetro calibrado',
    });

    const updated = service.getAssignmentById('asg-204')!;
    expect(updated.tasks.length).toBe(initialTasks + 1);
  });

  it('restringe las evidencias fotográficas a un máximo de 5', () => {
    const asg = service.getAssignmentById('asg-204')!;
    expect(asg.evidences.length).toBe(2);

    for (let i = 1; i <= 3; i++) {
      const res = service.addEvidence({
        assignmentId: 'asg-204',
        fileName: `Foto-${i}.jpg`,
        mimeType: 'image/jpeg',
        fileSizeBytes: 1024000,
      });
      expect(res.success).toBe(true);
    }

    expect(service.getAssignmentById('asg-204')!.evidences.length).toBe(5);

    const overflow = service.addEvidence({
      assignmentId: 'asg-204',
      fileName: 'Foto-6-Extra.jpg',
      mimeType: 'image/jpeg',
      fileSizeBytes: 1024000,
    });

    expect(overflow.success).toBe(false);
    expect(overflow.message).toContain('5 fotos');
    expect(service.getAssignmentById('asg-204')!.evidences.length).toBe(5);
  });

  it('registra incumplimiento formal y conserva historial cronológico en timeline', () => {
    page.onRegisterNonCompliance({
      assignmentId: 'asg-204',
      title: 'Desfase en cota de nivelación',
      description: 'Ducto sanitario presenta 4cm fuera de plano',
      type: 'calidad',
      severity: 'alta',
    });

    const updated = service.getAssignmentById('asg-204')!;
    expect(updated.hasNonCompliance).toBe(true);
    expect(updated.nonCompliances?.length).toBe(1);

    const timeline = page.timelineEvents();
    expect(timeline.some((t) => t.type === 'non_compliance')).toBe(true);
  });

  it('permite reabrir una asignación y conserva trazabilidad previa', () => {
    page.onConfirmReopen({
      assignmentId: 'asg-204',
      reason: 'Autorizada prórroga de obra por lluvias',
      newDueDateIso: '2026-11-20',
      newEstimatedMinutes: 180,
    });

    const updated = service.getAssignmentById('asg-204')!;
    expect(updated.status).toBe('in_progress');
    expect(updated.dueDateIso).toBe('2026-11-20');
    expect(updated.estimatedMinutes).toBe(180);
    expect(updated.statusHistory?.some((h) => h.note?.includes('Reapertura'))).toBe(true);
  });

  it('genera iniciales limpias de usuario sin emojis ni fotos falsas', () => {
    expect(page.getUserInitials('Carlos Pérez')).toBe('CP');
    expect(page.getUserInitials('Laura Gómez')).toBe('LG');
    expect(page.getUserInitials('Andrés Ruiz')).toBe('AR');
    expect(page.getUserInitials('Admin')).toBe('AD');
    expect(page.getUserInitials(null)).toBe('CO');
  });

  it('gestiona respuestas en el feed de novedades', () => {
    const feedbackId = 'fb-204-1';
    page.toggleReplyInput(feedbackId);
    expect(page['activeReplyPostId']()).toBe(feedbackId);

    page['replyDraftText'].set('Se valida la solución propuesta con el maestro de obra.');
    page.onSubmitReply(feedbackId);

    const asg = service.getAssignmentById('asg-204')!;
    const fb = asg.feedbacks?.find((f) => f.id === feedbackId);
    expect(fb?.replies?.length).toBeGreaterThanOrEqual(2);
    expect(fb?.replies?.some((r) => r.comment.includes('maestro de obra'))).toBe(true);
    expect(page['activeReplyPostId']()).toBeNull();
  });
});
