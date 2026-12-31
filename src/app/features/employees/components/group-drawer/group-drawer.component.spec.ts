import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SessionService } from '@core/auth/services/session.service';
import { ApiService } from '@core/http/api.service';
import { PermissionService } from '@core/permissions/services/permission.service';

import type { GroupsOverview, PermissionGroup } from '../../models/group.model';
import { GroupsService } from '../../services/groups.service';
import { GroupDrawerComponent } from './group-drawer.component';

const group = (id: string, extra: Partial<PermissionGroup> = {}): PermissionGroup => ({
  id,
  name: `Grupo ${id}`,
  description: '',
  isAdmin: false,
  isDefault: false,
  permissions: ['projects:read'],
  allProjects: false,
  projectIds: ['p1'],
  assignableGroupIds: [],
  memberIds: ['ana'],
  pendingInvitations: 0,
  editable: true,
  assignable: true,
  ...extra,
});
const overview = (...groups: PermissionGroup[]): GroupsOverview => ({
  canCreate: true,
  projects: [
    { id: 'p1', code: 'P-1', name: 'Torre Norte' },
    { id: 'p2', code: 'P-2', name: 'Plaza Sur' },
  ],
  groups: [group('admin', { isAdmin: true, editable: false, memberIds: ['yo'] }), ...groups],
  modules: [
    {
      code: 'projects',
      name: 'Proyectos',
      description: '',
      inPlan: true,
      permissions: [
        { code: 'projects:read', name: 'Ver proyectos', grantable: true },
        { code: 'projects:create', name: 'Crear proyectos', grantable: true },
        { code: 'projects:archive', name: 'Archivar proyectos', grantable: false },
      ],
    },
  ],
});
const PEOPLE = ['yo', 'ana', 'ben'].map((id) => ({
  id,
  name: id,
  email: `${id}@acme.co`,
  avatarUrl: null,
  status: 'active' as const,
}));

describe('GroupDrawerComponent', () => {
  const api = { get: vi.fn(), post: vi.fn(), patch: vi.fn(), put: vi.fn() };
  const closed = vi.fn();

  async function open(target: PermissionGroup | null) {
    api.get.mockReturnValue(of(overview(group('g1'))));
    TestBed.inject(GroupsService).load().subscribe();
    const fixture = TestBed.createComponent(GroupDrawerComponent);
    fixture.componentRef.setInput('group', target);
    fixture.componentRef.setInput('people', PEOPLE);
    fixture.componentInstance.closed.subscribe(closed);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const box = (text: string) =>
      [...root.querySelectorAll('label')].find((l) => l.textContent?.includes(text))!.querySelector('input')!;
    const open = async () => {
      root.querySelector<HTMLButtonElement>('[aria-label="Ver acciones de Proyectos"]')!.click();
      await fixture.whenStable();
    };
    const press = async (text: string) => {
      [...root.querySelectorAll('button')].find((b) => b.textContent?.includes(text))!.click();
      await fixture.whenStable();
    };
    const type = async (label: string, value: string) => {
      const field = box(label);
      field.value = value;
      field.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    };
    return { root, box, press, type, open };
  }

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: ApiService, useValue: api },
        { provide: SessionService, useValue: { user: () => ({ id: 'yo' }) } },
        { provide: PermissionService, useValue: { hasBackendPermission: () => true } },
      ],
    });
  });

  it('guarda permisos y usuarios, y no manda lo que no cambió', async () => {
    api.patch.mockReturnValue(of(overview(group('g1'))));
    api.put.mockReturnValue(of(overview(group('g1'))));
    const { box, press, open: showActions } = await open(group('g1'));
    await showActions();
    expect(box('Archivar proyectos').disabled).toBe(true);
    box('Crear proyectos').click();
    await press('Usuarios (1)');
    expect(box('Eres tú').disabled).toBe(true);
    box('ana@').click();
    box('ben@').click();
    await press('Guardar cambios');
    expect(api.patch.mock.calls[0]!.slice(0, 2)).toEqual([
      '/groups/g1',
      expect.objectContaining({ permissions: ['projects:read', 'projects:create'] }),
    ]);
    expect(api.put.mock.calls[0]!.slice(0, 2)).toEqual(['/groups/g1/members', { add: ['ben'], remove: ['ana'] }]);
    expect(closed).toHaveBeenCalledWith('Grupo g1');

    api.patch.mockClear();
    const again = await open(group('g1'));
    await again.press('Guardar cambios');
    expect(api.patch).not.toHaveBeenCalled();
  });

  it('crea el grupo una sola vez aunque falle agregar los usuarios', async () => {
    const created = group('nuevo', { name: 'Auditoría', permissions: [], projectIds: [], memberIds: [] });
    api.post.mockReturnValue(of(overview(group('g1'), created)));
    api.put.mockReturnValueOnce(throwError(() => ({ userMessage: 'No se pudo agregar' })));
    const { root, box, press, type } = await open(null);
    await press('Crear grupo');
    expect(root.textContent).toContain('Escribe el nombre');
    expect(api.post).not.toHaveBeenCalled();

    await type('Nombre', 'Auditoría');
    await press('Usuarios (0)');
    box('ben@').click();
    await press('Crear grupo');
    expect(root.textContent).toContain('No se pudo agregar');
    expect(closed).not.toHaveBeenCalled();

    api.put.mockReturnValue(of(overview(group('g1'), created)));
    await press('Crear grupo');
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.put.mock.calls[1]!.slice(0, 2)).toEqual(['/groups/nuevo/members', { add: ['ben'], remove: [] }]);
    expect(closed).toHaveBeenCalledWith('Auditoría');
  });

  it('Administradores solo permite cambiar sus usuarios', async () => {
    const { root, box, press, open: showActions } = await open(overview().groups[0]!);
    await showActions();
    expect(box('Crear proyectos').disabled).toBe(true);
    expect(root.textContent).toContain('Puede todo');
    await press('Usuarios (1)');
    expect(box('ben@').disabled).toBe(false);
  });

  it('limita el grupo a los proyectos elegidos o lo abre a todos', async () => {
    api.patch.mockReturnValue(of(overview(group('g1'))));
    const { root, box, press } = await open(group('g1'));
    expect(root.textContent).toContain('1 pantalla en 1 proyecto');
    box('Plaza Sur').click();
    await press('Guardar cambios');
    expect(api.patch.mock.calls[0]![1]).toMatchObject({ allProjects: false, projectIds: ['p1', 'p2'] });

    const again = await open(group('g1'));
    again.box('Todos los proyectos').click();
    await again.press('Guardar cambios');
    expect(api.patch.mock.calls[1]![1]).toMatchObject({ allProjects: true, projectIds: [] });
  });

  it('un nivel configura la pantalla completa', async () => {
    api.patch.mockReturnValue(of(overview(group('g1'))));
    const { root, press } = await open(group('g1'));
    expect(root.textContent).toContain('Solo consulta');
    await press('Todo');
    await press('Guardar cambios');
    // «Archivar» no lo puede conceder quien configura.
    expect(api.patch.mock.calls[0]![1].permissions).toEqual(['projects:read', 'projects:create']);
  });

  it('sin permiso sobre el grupo solo se consulta', async () => {
    const { root } = await open(group('g1', { editable: false, assignable: false }));
    expect(root.textContent).toContain('Solo consulta: tu grupo');
    expect(root.textContent).not.toContain('Guardar cambios');
  });
});
