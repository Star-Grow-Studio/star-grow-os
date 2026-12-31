import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { StorageService, STORAGE_KEYS } from '@core/storage';

import { ProjectPhotosApi } from './project-photos-api';
import { ProjectWorkApi } from './project-work-api';
import { ProjectsApi } from './projects-api';
import { DEFAULT_PROJECT_QUERY, ProjectsService } from './projects.service';
import { FakePhotosApi, FakeProjectsApi, FakeWorkApi, MemoryStorage, appError, makeProject } from './testing/projects-testing';

describe('ProjectsService', () => {
  let api: FakeProjectsApi;
  let storage: MemoryStorage;
  let work: FakeWorkApi;

  const createService = (): ProjectsService => TestBed.inject(ProjectsService);

  beforeEach(() => {
    api = new FakeProjectsApi();
    storage = new MemoryStorage();
    work = new FakeWorkApi();
    api.items = [
      makeProject({ id: 'p-1', code: 'P-1', name: 'Uno' }),
      makeProject({ id: 'p-2', code: 'P-2', name: 'Dos' }),
    ];
    TestBed.configureTestingModule({
      providers: [
        { provide: ProjectsApi, useValue: api },
        { provide: ProjectPhotosApi, useValue: new FakePhotosApi() },
        { provide: ProjectWorkApi, useValue: work },
        { provide: StorageService, useValue: storage },
      ],
    });
  });

  describe('listado', () => {
    it('carga la página y expone proyectos, total y estado', () => {
      const service = createService();
      expect(service.state()).toBe('idle');

      service.load();

      expect(service.state()).toBe('ready');
      expect(service.projects().map((p) => p.id)).toEqual(['p-1', 'p-2']);
      expect(service.total()).toBe(2);
    });

    it('al cambiar filtros vuelve a la primera página', () => {
      const service = createService();
      service.load({ offset: 40 });
      service.load({ status: 'completed' });

      expect(api.listCalls.at(-1)).toMatchObject({ status: 'completed', offset: 0 });
    });

    it('respeta el offset cuando se pide explícitamente (paginación)', () => {
      const service = createService();
      service.load({ search: 'abc' });
      service.load({ offset: 20 });

      expect(api.listCalls.at(-1)).toMatchObject({ search: 'abc', offset: 20 });
    });

    it('conserva el resto de la consulta al aplicar un filtro', () => {
      const service = createService();
      service.load({ sortBy: 'name', sortDir: 'asc' });
      service.load({ client: 'Acme' });

      expect(service.query()).toMatchObject({ sortBy: 'name', sortDir: 'asc', client: 'Acme' });
    });

    it('refresh repite la consulta vigente sin alterarla', () => {
      const service = createService();
      service.load({ offset: 20 });
      service.refresh();

      expect(api.listCalls.at(-1)).toMatchObject({ offset: 20 });
    });

    it('marca el estado de error y conserva lo ya cargado', () => {
      const service = createService();
      service.load();
      api.failWith = appError('server');
      service.refresh();

      expect(service.state()).toBe('error');
      expect(service.projects()).toHaveLength(2);
    });

    it('usa la consulta por defecto antes de cargar', () => {
      expect(createService().query()).toEqual(DEFAULT_PROJECT_QUERY);
    });
  });

  describe('KPIs y filtros', () => {
    it('loadOverview alimenta KPIs y facetas', () => {
      const service = createService();
      service.loadOverview();

      expect(service.kpis()).toMatchObject({ totalProjects: 2, completedCount: 0, attentionCount: 0 });
      expect(service.facets().clients).toEqual(['Cliente']);
    });
  });

  describe('escritura', () => {
    it('create deja el proyecto como actual y refresca los KPIs', () => {
      const service = createService();
      let created = '';
      service.create({ code: 'P-9', name: 'Nuevo', client: 'C', owner: 'O', startDate: '2026-10-02', endDate: '2026-11-30' })
        .subscribe((p) => (created = p.id));

      expect(created).toBe('p-new');
      expect(service.current()?.code).toBe('P-9');
      expect(api.summaryCalls).toBe(1);
    });

    it('create propaga el error al llamante', () => {
      const service = createService();
      api.failWith = appError('conflict');
      let kind = '';
      service
        .create({ code: 'P-1', name: 'Dup', client: 'C', owner: 'O', startDate: '2026-10-02', endDate: '2026-11-30' })
        .subscribe({ error: (e) => (kind = e.kind) });

      expect(kind).toBe('conflict');
    });

    it('update reemplaza el proyecto en el listado y en el detalle abierto', () => {
      const service = createService();
      service.load();
      service.loadProject('p-1').subscribe();

      service.update('p-1', { name: 'Renombrado', description: 'Nueva' }).subscribe();

      expect(service.projects().find((p) => p.id === 'p-1')?.name).toBe('Renombrado');
      expect(service.current()).toMatchObject({ name: 'Renombrado', description: 'Nueva' });
      expect(api.summaryCalls).toBeGreaterThan(0);
    });

    it('archive lo quita del listado, descuenta el total y cierra el detalle', () => {
      const service = createService();
      service.load();
      service.loadProject('p-1').subscribe();

      service.archive('p-1').subscribe();

      expect(service.projects().map((p) => p.id)).toEqual(['p-2']);
      expect(service.total()).toBe(1);
      expect(service.current()).toBeNull();
    });

    it('archive que falla no toca el listado', () => {
      const service = createService();
      service.load();
      api.failWith = appError('forbidden');
      service.archive('p-1').subscribe({ error: () => undefined });

      expect(service.projects()).toHaveLength(2);
      expect(service.total()).toBe(2);
    });
  });

  describe('detalle', () => {
    it('loadProject deja el proyecto disponible por id', () => {
      const service = createService();
      service.loadProject('p-2').subscribe();

      expect(service.getProjectById('p-2')?.name).toBe('Dos');
    });

    it('loadProject propaga not-found', () => {
      const service = createService();
      let kind = '';
      service.loadProject('nope').subscribe({ error: (e) => (kind = e.kind) });

      expect(kind).toBe('not-found');
    });
  });

  describe('equipo y tareas', () => {
    const task = { id: 't-1', name: 'Tarea', assignee: 'Ana', dueDate: '18 Nov', status: 'completed' as const };
    const legacy = { 'p-1': { team: [{ name: 'Ana', role: 'R' }], tasks: [task] }, 'p-2': { team: [], tasks: [task] } };

    it('loadProject trae las tareas del servidor y las cuenta', () => {
      work.work = { team: [], invitations: [], tasks: [task], activities: [] };
      const service = createService();
      service.loadProject('p-1').subscribe();

      expect(service.current()).toMatchObject({ tasksTotal: 1, tasksCompleted: 1, tasks: [task] });
    });

    it('traslada una sola vez lo que quedó en este navegador', () => {
      storage.write(STORAGE_KEYS.projectExtras, legacy);
      createService().loadProject('p-1').subscribe();

      expect(work.imported).toEqual([{ projectId: 'p-1', legacy: legacy['p-1'] }]);
      expect(Object.keys(storage.read<object>(STORAGE_KEYS.projectExtras)!)).toEqual(['p-2']);
    });

    it('si el traslado falla, conserva los datos y abre el proyecto', () => {
      storage.write(STORAGE_KEYS.projectExtras, legacy);
      work.failWith = appError('network');
      const service = createService();
      service.loadProject('p-1').subscribe();

      expect(service.current()?.id).toBe('p-1');
      expect(storage.read(STORAGE_KEYS.projectExtras)).toEqual(legacy);
    });

    it('no traslada si el servidor ya tiene tareas o si solo se puede consultar', () => {
      storage.write(STORAGE_KEYS.projectExtras, legacy);
      api.items = [makeProject({ id: 'p-1', actions: ['projects:read'] }), makeProject({ id: 'p-2' })];
      const service = createService();
      service.loadProject('p-1').subscribe();
      work.work = { team: [], invitations: [], tasks: [task], activities: [] };
      service.loadProject('p-2').subscribe();

      expect(work.imported).toEqual([]);
    });
  });
});
