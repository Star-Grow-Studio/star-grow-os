import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RequestsService } from '../../services/requests.service';
import { RequestDetailPage } from './request-detail.page';

const request = {
  id: 'r1',
  status: 'RECEIVED',
  activities: [{ type: 'public_response' }, { type: 'internal_note' }, { type: 'client_observation' }],
};

describe('RequestDetailPage', () => {
  const service = {
    changes: () => of({ type: 'connected' }),
    collaborators: signal([{ id: 'u1', name: 'Laura' }]),
    canManageRequests: () => true,
    getRequestById: () => request,
    loadCollaborators: vi.fn(),
    loadOne: vi.fn(() => of(true)),
    assignEmployee: vi.fn(),
    addActivity: vi.fn(),
  };
  let page: RequestDetailPage;

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: RequestsService, useValue: service },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 'r1' } } } },
      ],
    });
    page = TestBed.runInInjectionContext(() => new RequestDetailPage());
  });

  it('carga la solicitud de la ruta', () => {
    expect(service.loadOne).toHaveBeenCalledWith('r1');
    // Una carga inicial y otra al conectar el stream.
    expect(service.loadOne).toHaveBeenCalledTimes(2);
    expect(page.loading()).toBe(false);
  });

  it('pide confirmación antes de cambiar el estado', () => {
    page.onSelectStatusChange('REJECTED');
    expect(page.isStatusModalOpen()).toBe(true);
  });

  it('asigna el responsable elegido e ignora «sin asignar»', () => {
    page.onCollaboratorChange('unassigned');
    page.onCollaboratorChange('u1');
    expect(service.assignEmployee).toHaveBeenCalledTimes(1);
  });

  it('conserva el texto si el mensaje no se pudo registrar', () => {
    service.addActivity.mockReturnValue(of(false));
    page.composerText.set('hola');
    page.submitActivity();
    expect(page.composerText()).toBe('hola');
    service.addActivity.mockReturnValue(of(true));
    page.submitActivity();
    expect(page.composerText()).toBe('');
  });

  it('separa las respuestas públicas de las notas internas', () => {
    page.activityFilter.set('internal');
    expect(page.filteredActivities().map((a) => a.type)).toEqual(['internal_note']);
    page.activityFilter.set('client');
    expect(page.filteredActivities().map((a) => a.type)).toEqual(['client_observation']);
  });
});
