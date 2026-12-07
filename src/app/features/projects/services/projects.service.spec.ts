import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { StorageService, STORAGE_KEYS } from '@core/storage';

import { applyAddProjectTasks } from '../utils/project-mutations.util';
import { ProjectPhotosApi } from './project-photos-api';
import { ProjectsApi } from './projects-api';
import { DEFAULT_PROJECT_QUERY, ProjectsService } from './projects.service';
import { FakePhotosApi, FakeProjectsApi, MemoryStorage, appError, makeProject } from './testing/projects-testing';

describe('ProjectsService', () => {
  let api: FakeProjectsApi;
  let storage: MemoryStorage;

  const createService = (): ProjectsService => TestBed.inject(ProjectsService);

  beforeEach(() => {
    api = new FakeProjectsApi();
    storage = new MemoryStorage();
    api.items = [
      makeProject({ id: 'p-1', code: 'P-1', name: 'Uno' }),
      makeProject({ id: 'p-2', code: 'P-2', name: 'Dos' }),
    ];
    TestBed.configureTestingModule({
      providers: [
        { provide: ProjectsApi, useValue: api },
        { provide: ProjectPhotosApi, useValue: new FakePhotosApi() },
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

  describe('datos locales (tareas, fotos, equipo)', () => {
    it('mutateProject conserva los cambios aunque la API devuelva de nuevo el proyecto', () => {
      const service = createService();
      service.load();

      service.mutateProject('p-1', (p) =>
        applyAddProjectTasks(p, [
          { name: 'Tarea', assignee: 'Laura Gómez', dueDateIso: '2026-11-18', status: 'completed' },
        ]).project,
      );
      expect(service.getProjectById('p-1')?.tasks).toHaveLength(1);

      // La API no conoce las tareas: al recargar, se vuelven a aplicar encima.
      service.refresh();
      expect(service.getProjectById('p-1')?.tasks).toHaveLength(1);
      expect(service.getProjectById('p-1')?.tasksCompleted).toBe(1);
    });

    it('no envía las tareas a la API al editar el proyecto', () => {
      const service = createService();
      service.load();
      service.mutateProject('p-1', (p) =>
        applyAddProjectTasks(p, [
          { name: 'Tarea', assignee: 'A', dueDateIso: '2026-11-18', status: 'pending' },
        ]).project,
      );

      service.update('p-1', { name: 'Otro' }).subscribe();

      expect(api.items.find((p) => p.id === 'p-1')?.tasks).toBeUndefined();
      expect(service.getProjectById('p-1')?.tasks).toHaveLength(1);
    });

    it('persiste los datos locales y los recupera en una nueva instancia', () => {
      const first = createService();
      first.load();
      first.mutateProject('p-1', (p) =>
        applyAddProjectTasks(p, [
          { name: 'Tarea', assignee: 'A', dueDateIso: '2026-11-18', status: 'pending' },
        ]).project,
      );
      expect(storage.data.has(STORAGE_KEYS.projectExtras)).toBe(true);

      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [
          { provide: ProjectsApi, useValue: api },
          { provide: ProjectPhotosApi, useValue: new FakePhotosApi() },
          { provide: StorageService, useValue: storage },
        ],
      });
      const second = createService();
      second.load();

      expect(second.getProjectById('p-1')?.tasks).toHaveLength(1);
    });

    it('descarta las fotos base64 que guardaban versiones anteriores (ahora viven en el servidor)', () => {
      storage.write(STORAGE_KEYS.projectExtras, {
        'p-1': { tasks: [], photos: [{ id: 'x', imageUrl: 'data:image/jpeg;base64,AAAA' }] },
      });
      const service = createService();
      service.load();

      expect(service.getProjectById('p-1')?.photos).toBeUndefined();
      service.mutateProject('p-1', (p) => ({ ...p, tasks: [] }));
      expect(JSON.stringify(storage.data.get(STORAGE_KEYS.projectExtras))).not.toContain('base64');
    });

    it('descarta los datos locales de un proyecto archivado', () => {
      const service = createService();
      service.load();
      service.mutateProject('p-1', (p) =>
        applyAddProjectTasks(p, [
          { name: 'Tarea', assignee: 'A', dueDateIso: '2026-11-18', status: 'pending' },
        ]).project,
      );

      service.archive('p-1').subscribe();

      const stored = storage.read<Record<string, unknown>>(STORAGE_KEYS.projectExtras) ?? {};
      expect('p-1' in stored).toBe(false);
    });

    it('mutateProject devuelve undefined si el proyecto no está cargado', () => {
      expect(createService().mutateProject('zzz', (p) => ({ ...p }))).toBeUndefined();
    });
  });
});
