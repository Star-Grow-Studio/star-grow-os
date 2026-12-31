import { TestBed } from '@angular/core/testing';
import { of, type Observable } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SessionService } from '@core/auth/services/session.service';
import { ApiService } from '@core/http/api.service';
import { NotificationService } from '@core/notifications/services/notification.service';
import { PermissionService } from '@core/permissions/services/permission.service';

import { EmployeesListPage } from './employees-list.page';

const person = (id: string, extra: object = {}) => ({
  id, email: `${id}@acme.co`, name: `Persona ${id}`, phone: null, jobTitle: null, specialty: null, avatarUrl: null,
  status: 'active', joinedAt: '2026-01-01', lastActiveAt: null, groups: [{ id: 'g1', name: 'Colaboradores', isAdmin: false }], projects: [],
  active: 0, inProgress: 0, completed: 0, total: 0, ...extra,
});

const GROUPS = {
  modules: [],
  groups: [{ id: 'g1', assignable: true }, { id: 'admin', assignable: false }],
  canCreate: false,
};

describe('EmployeesListPage', () => {
  const api = {
    get: vi.fn((path: string): Observable<unknown> =>
      of(
        path === '/collaborators'
          ? [person('yo'), person('ana', { inProgress: 1, active: 1, completed: 3, total: 4 })]
          : path === '/projects' ? { items: [] } : GROUPS,
      ),
    ),
    post: vi.fn(() => of({})),
    patch: vi.fn(() => of({})),
    put: vi.fn(() => of({})),
  };
  let granted: string[];

  async function create() {
    const fixture = TestBed.createComponent(EmployeesListPage);
    await fixture.whenStable();
    return { page: fixture.componentInstance, root: fixture.nativeElement as HTMLElement };
  }

  beforeEach(() => {
    vi.clearAllMocks();
    granted = ['users:read', 'users:create', 'users:update', 'users:assign-role', 'employees:manage', 'projects:read'];
    TestBed.configureTestingModule({
      providers: [
        { provide: ApiService, useValue: api },
        { provide: NotificationService, useValue: { success: vi.fn() } },
        { provide: SessionService, useValue: { user: () => ({ id: 'yo' }) } },
        { provide: PermissionService, useValue: { hasBackendPermission: (code: string) => granted.includes(code) } },
      ],
    });
  });

  it('muestra a las personas reales y deduce quién está en campo', async () => {
    const { page, root } = await create();
    expect(page.filteredEmployees.map((e) => e.status)).toEqual(['active', 'in_field']);
    expect(page.kpis).toMatchObject({ completed: 3, assigned: 4, completedRate: 75 });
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
    page.handleSaveEmployee({ email: 'nuevo@acme.co', groupIds: ['g1'] });
    expect(api.post).toHaveBeenCalledWith('/users/invitations', { email: 'nuevo@acme.co', groupIds: ['g1'] });
    page.handleToggleStatus({ id: 'ana', newStatus: 'inactive' });
    expect(api.post).toHaveBeenCalledWith('/users/ana/deactivate');
  });

  it('guarda los datos de campo y los proyectos', async () => {
    const { page } = await create();
    page.handleSaveEmployee({
      id: 'ana',
      profile: { phone: '300', jobTitle: 'Técnica', specialty: 'Sin especialidad', projectIds: ['p1'] },
    });
    expect(api.put).not.toHaveBeenCalled();
    expect(api.patch).toHaveBeenCalledWith('/collaborators/ana', {
      phone: '300', jobTitle: 'Técnica', specialty: '', projectIds: ['p1'],
    });
  });

  it('cambia los grupos sin tocar los datos de campo', async () => {
    const { page } = await create();
    page.handleSaveEmployee({ id: 'ana', groupIds: ['g1', 'g2'] });
    expect(api.put).toHaveBeenCalledWith('/users/ana/groups', { groupIds: ['g1', 'g2'] });
    expect(api.patch).not.toHaveBeenCalled();
    expect(page.canChangeGroupsOf(page.employees[0])).toBe(false);
    expect(page.canChangeGroupsOf(page.employees[1])).toBe(true);
  });

  it('no ofrece acciones sobre quien está en un grupo que uno no puede asignar', async () => {
    const { page } = await create();
    const jefe = { ...page.employees[1]!, groups: [{ id: 'admin', name: 'Administradores', isAdmin: true }] };
    expect(page.canChangeStatusOf(jefe)).toBe(false);
    expect(page.canChangeGroupsOf(jefe)).toBe(false);
    expect(page.canChangeStatusOf(page.employees[1]!)).toBe(true);
  });

  it('quien solo consulta no ve acciones', async () => {
    granted = ['users:read'];
    const { root } = await create();
    expect(root.textContent).toContain('Persona ana');
    expect(root.textContent).not.toContain('Nuevo usuario');
    expect(root.querySelector('[title="Editar usuario"], [title="Desactivar usuario"]')).toBeNull();
  });

  it('al editar explica por qué ve cada proyecto', async () => {
    const viewer = (id: string, name: string, reach: object) => ({
      id, name, description: '', isAdmin: false, permissions: ['projects:read'], allProjects: false, projectIds: [],
      memberIds: [], assignableGroupIds: [], assignable: true, ...reach,
    });
    const all = [{ id: 'p1', name: 'Torre', code: 'P-1' }, { id: 'p2', name: 'Puente', code: 'P-2' }];
    api.get.mockImplementation((path: string) =>
      of<unknown>(
        path === '/collaborators'
          ? [
              person('ana', {
                projects: [{ ...all[0], position: 'Topógrafa' }], workProjects: [all[0]],
                groups: [{ id: 'aud', name: 'Auditores', isAdmin: false }],
              }),
              person('jefe', { groups: [{ id: 'lid', name: 'Líderes', isAdmin: false }] }),
            ]
          : path === '/projects' ? { items: all } : {
              ...GROUPS,
              groups: [
                viewer('aud', 'Auditores', { projectIds: ['p2'] }),
                viewer('lid', 'Líderes', { allProjects: true }),
              ],
            },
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
    const sections = (root: Element) =>
      [...root.querySelectorAll('.projects__group')].map((g) => g.textContent!.replace(/\s+/g, ' ').trim());
    expect(sections(ana)).toEqual([
      expect.stringMatching(/^En el equipoP-1TorreTopógrafa/),
      expect.stringMatching(/^Por sus gruposP-2PuenteAuditores/),
      expect.stringMatching(/^Por sus asignacionesP-1Torre/),
      expect.stringMatching(/^Solo consultaP-2PuenteYa lo ve por Auditores/),
    ]);
    expect(sections(await edit(1))).toEqual([expect.stringMatching(/^Por sus gruposTodos los proyectosLíderes/)]);
  });
});
