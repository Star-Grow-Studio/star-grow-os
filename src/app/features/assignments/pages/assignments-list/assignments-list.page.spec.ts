import '@angular/compiler';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { Router } from '@angular/router';
import { AssignmentsListPage } from './assignments-list.page';
import { AssignmentsService } from '../../services/assignments.service';
import { UserRole } from '@core/permissions/models/role.model';

describe('AssignmentsListPage', () => {
  let page: AssignmentsListPage;
  let service: AssignmentsService;

  beforeEach(() => {
    service = new AssignmentsService();
    const mockRouter = {
      navigate: vi.fn(),
    } as unknown as Router;
    page = new AssignmentsListPage(service, mockRouter);
  });

  it('inicializa y expone las métricas reactivas del servicio', () => {
    expect(page.kpis()).toBeDefined();
    expect(page.kpis().total).toBeGreaterThanOrEqual(5);
  });

  it('gestiona la paginación correctamente', () => {
    expect(page.currentPage()).toBe(1);
    expect(page.totalPages()).toBeGreaterThanOrEqual(1);
    expect(page.paginationSummary()).toContain('Mostrando');
  });

  it('permite abrir y cerrar el modal de creación rápida para roles autorizados', () => {
    expect(page.isFormModalOpen()).toBe(false);
    page.openCreateModal();
    expect(page.isFormModalOpen()).toBe(true);

    page.closeCreateModal();
    expect(page.isFormModalOpen()).toBe(false);
  });

  it('identifica correctamente el rol Empleado para restringir acciones de creación', () => {
    expect(page.isEmployee()).toBe(false);

    page.simulatedRole.set(UserRole.EMPLOYEE);
    expect(page.isEmployee()).toBe(true);
  });

  it('mapea correctamente las etiquetas de estado en español', () => {
    expect(page.getStatusBadgeLabel('in_progress')).toBe('En curso');
    expect(page.getStatusBadgeLabel('completed')).toBe('Completada');
    expect(page.getStatusBadgeLabel('pending')).toBe('Pendiente');
    expect(page.getStatusBadgeLabel('stand_by')).toBe('En espera');
    expect(page.getStatusBadgeLabel('overdue')).toBe('Vencida');
  });
});
