import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RequestsService } from '../../services/requests.service';
import { RequestsListPage } from './requests-list.page';

describe('RequestsListPage', () => {
  const configs = [
    { projectId: 'p1', projectName: 'A', slug: 'a-1', isEnabled: false },
    { projectId: 'p2', projectName: 'B', slug: 'b-2', isEnabled: true },
  ];
  const service = {
    changes: () => of({ type: 'connected' }),
    kpis: signal({ total: 0 }),
    requests: signal([]),
    collaborators: signal([{ id: 'u1', name: 'Laura' }]),
    portalConfigs: signal(configs),
    canManageRequests: () => true,
    getRequests: () => [],
    load: vi.fn(),
    loadPortals: vi.fn(),
    loadCollaborators: vi.fn(),
  };
  let page: RequestsListPage;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: RequestsService, useValue: service },
        { provide: Router, useValue: { navigate: vi.fn() } },
      ],
    });
    page = TestBed.runInInjectionContext(() => new RequestsListPage());
  });

  it('carga la bandeja, los portales y los responsables', () => {
    expect(service.load).toHaveBeenCalled();
    expect(service.loadPortals).toHaveBeenCalled();
    expect(page.assigneeOptions().map((o) => o.value)).toEqual(['all', 'u1']);
  });

  it('enlaza el primer portal publicado y abre el panel del primero', () => {
    expect(page.currentProjectPortalRoute()).toBe('/solicitudes/b-2');
    page.openPortalDrawer();
    expect(page.selectedConfigProject()).toBe('p1');
    expect(page.isPortalDrawerOpen()).toBe(true);
  });

  it('resetea los filtros', () => {
    page.searchTerm.set('x');
    expect(page.hasActiveFilters()).toBe(true);
    page.resetFilters();
    expect(page.hasActiveFilters()).toBe(false);
  });

  it('genera las iniciales del nombre', () => {
    expect(page.getInitials('Laura Gómez')).toBe('LG');
    expect(page.getInitials('')).toBe('IN');
  });
});
