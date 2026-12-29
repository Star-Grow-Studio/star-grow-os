import { TestBed } from '@angular/core/testing';
import { of, type Observable } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SessionService } from '@core/auth/services/session.service';
import { ApiService } from '@core/http/api.service';
import { NotificationService } from '@core/notifications/services/notification.service';

import { EmployeesListPage } from './employees-list.page';

const person = (id: string, extra: object = {}) => ({
  id, email: `${id}@acme.co`, name: `Persona ${id}`, phone: null, jobTitle: null, specialty: null, avatarUrl: null,
  status: 'active', joinedAt: '2026-01-01', lastActiveAt: null, roleName: 'Colaborador', projects: [],
  active: 0, inProgress: 0, completed: 0, total: 0, ...extra,
});

describe('EmployeesListPage', () => {
  const api = {
    get: vi.fn((path: string): Observable<unknown> =>
      of(
        path === '/collaborators'
          ? [person('yo'), person('ana', { inProgress: 1, active: 1, completed: 3, total: 4 })]
          : path === '/projects' ? { items: [] } : [],
      ),
    ),
    post: vi.fn(() => of({})),
    patch: vi.fn(() => of({})),
  };

  async function create() {
    const fixture = TestBed.createComponent(EmployeesListPage);
    await fixture.whenStable();
    return { page: fixture.componentInstance, root: fixture.nativeElement as HTMLElement };
  }

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: ApiService, useValue: api },
        { provide: NotificationService, useValue: { success: vi.fn() } },
        { provide: SessionService, useValue: { user: () => ({ id: 'yo' }) } },
      ],
    });
  });

  it('muestra a las personas reales y deduce quién está en campo', async () => {
    const { page, root } = await create();
    expect(page.filteredEmployees.map((e) => e.status)).toEqual(['active', 'in_field']);
    // El promedio solo cuenta a quien tiene labores.
    expect(page.kpis.avgPerformance).toBe(75);
    expect(root.textContent).toContain('Persona ana');
    expect(root.textContent).toContain('—');
  });

  it('no permite desactivarse a sí mismo', async () => {
    const { page, root } = await create();
    expect(page.isSelf('yo')).toBe(true);
    expect(root.querySelectorAll('[title="Desactivar usuario"]')).toHaveLength(1);
  });

  it('invita al colaborador nuevo y desactiva sin borrar', async () => {
    const { page } = await create();
    page.handleSaveEmployee({ email: 'nuevo@acme.co', roleCode: 'employee' });
    expect(api.post).toHaveBeenCalledWith('/users/invitations', { email: 'nuevo@acme.co', roleCode: 'employee' });
    page.handleToggleStatus({ id: 'ana', newStatus: 'inactive' });
    expect(api.post).toHaveBeenCalledWith('/users/ana/deactivate');
  });

  it('guarda los datos de campo y los proyectos', async () => {
    const { page } = await create();
    page.handleSaveEmployee({ id: 'ana', phone: '300', roleTitle: 'Técnica', specialty: 'Sin especialidad', projectIds: ['p1'] });
    expect(api.patch).toHaveBeenCalledWith('/collaborators/ana', {
      phone: '300', jobTitle: 'Técnica', specialty: '', projectIds: ['p1'],
    });
  });

  it('al editar separa los proyectos de su equipo de los que solo consulta', async () => {
    const all = [{ id: 'p1', name: 'Torre', code: 'P-1' }, { id: 'p2', name: 'Puente', code: 'P-2' }];
    api.get.mockImplementation((path: string) =>
      of(
        path === '/collaborators'
          ? [person('ana', { projects: [{ ...all[0], position: 'Topógrafa' }] }), person('jefe', { seesAllProjects: true })]
          : path === '/projects' ? { items: all } : [],
      ),
    );
    const fixture = TestBed.createComponent(EmployeesListPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const edit = async (index: number) => {
      const page = fixture.componentInstance;
      page.openEditModal(page.filteredEmployees[index]);
      fixture.changeDetectorRef.markForCheck();
      await fixture.whenStable();
      return root.querySelector('.projects')!;
    };

    const ana = await edit(0);
    expect(ana.querySelector('.project-row')?.textContent).toContain('Topógrafa');
    expect([...ana.querySelectorAll('.project-check-card')].map((c) => c.textContent)).toEqual([
      expect.stringContaining('Puente'),
    ]);
    expect((await edit(1)).textContent).toContain('ya puede ver todos');
  });
});
