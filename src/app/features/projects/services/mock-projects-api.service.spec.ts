import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';

import { StorageService, STORAGE_KEYS } from '@core/storage';

import type { ProjectListQuery } from '../models/project.model';
import { MockProjectsApi } from './mock-projects-api.service';
import { PROJECTS_SEED } from './projects-seed.data';
import { MemoryStorage } from './testing/projects-testing';

const QUERY: ProjectListQuery = { limit: 50, offset: 0 };
const NEW = {
  code: 'P-9000',
  name: 'Proyecto nuevo',
  client: 'Cliente Nuevo',
  owner: 'Responsable Nuevo',
  startDate: '2026-10-02',
  endDate: '2026-11-30',
};

describe('MockProjectsApi', () => {
  let storage: MemoryStorage;

  const createApi = (): MockProjectsApi => TestBed.inject(MockProjectsApi);
  const errorOf = (promise: Promise<unknown>) =>
    promise.then(
      () => null,
      (error: { kind: string }) => error,
    );

  beforeEach(() => {
    storage = new MemoryStorage();
    TestBed.configureTestingModule({
      providers: [MockProjectsApi, { provide: StorageService, useValue: storage }],
    });
  });

  describe('datos iniciales', () => {
    it('arranca con el portafolio de ejemplo y fechas ISO', async () => {
      const page = await firstValueFrom(createApi().list(QUERY));
      expect(page.total).toBe(PROJECTS_SEED.length);
      expect(page.items.every((p) => /^\d{4}-\d{2}-\d{2}$/.test(p.startDate))).toBe(true);
    });

    it('descarta datos guardados con el formato antiguo de fechas', async () => {
      storage.write(STORAGE_KEYS.projects, [{ ...PROJECTS_SEED[0], startDate: '02 Octubre, 2026' }]);
      const page = await firstValueFrom(createApi().list(QUERY));
      expect(page.total).toBe(PROJECTS_SEED.length);
    });
  });

  describe('listado', () => {
    it('busca por código, nombre o cliente sin distinguir mayúsculas', async () => {
      const api = createApi();
      const byName = await firstValueFrom(api.list({ ...QUERY, search: 'teatro' }));
      const byCode = await firstValueFrom(api.list({ ...QUERY, search: 'p-1038' }));
      const byClient = await firstValueFrom(api.list({ ...QUERY, search: 'hospitalaria' }));

      expect(byName.items.map((p) => p.code)).toEqual(['P-1050']);
      expect(byCode.items.map((p) => p.code)).toEqual(['P-1038']);
      expect(byClient.items.map((p) => p.code)).toEqual(['P-1052']);
    });

    it('filtra por estado, cliente y responsable', async () => {
      const api = createApi();
      const status = await firstValueFrom(api.list({ ...QUERY, status: 'completed' }));
      const owner = await firstValueFrom(api.list({ ...QUERY, owner: 'CARLOS PÉREZ' }));
      const client = await firstValueFrom(api.list({ ...QUERY, client: 'grupo nuvolí' }));

      expect(status.items.map((p) => p.code)).toEqual(['P-1038']);
      expect(owner.items.every((p) => p.owner === 'Carlos Pérez')).toBe(true);
      expect(client.items).toHaveLength(1);
    });

    it('ordena por campo en ambas direcciones', async () => {
      const api = createApi();
      const asc = await firstValueFrom(api.list({ ...QUERY, sortBy: 'name', sortDir: 'asc' }));
      const desc = await firstValueFrom(api.list({ ...QUERY, sortBy: 'name', sortDir: 'desc' }));
      const byProgress = await firstValueFrom(api.list({ ...QUERY, sortBy: 'progress', sortDir: 'desc' }));

      const names = asc.items.map((p) => p.name);
      expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'es')));
      expect(desc.items.map((p) => p.name)).toEqual([...names].reverse());
      expect(byProgress.items[0].progress).toBe(100);
    });

    it('pagina e informa el total completo', async () => {
      const api = createApi();
      const page = await firstValueFrom(api.list({ limit: 2, offset: 2, sortBy: 'code', sortDir: 'asc' }));

      expect(page.items).toHaveLength(2);
      expect(page.total).toBe(PROJECTS_SEED.length);
      expect(page.offset).toBe(2);
    });
  });

  describe('crear', () => {
    it('crea con valores por defecto y lo deja primero', async () => {
      const api = createApi();
      const created = await firstValueFrom(api.create(NEW));
      const page = await firstValueFrom(api.list(QUERY));

      expect(created).toMatchObject({ status: 'in_progress', progress: 0 });
      expect(page.items[0].id).toBe(created.id);
      expect(page.total).toBe(PROJECTS_SEED.length + 1);
    });

    it('rechaza un código duplicado sin distinguir mayúsculas (conflict)', async () => {
      const error = await errorOf(firstValueFrom(createApi().create({ ...NEW, code: 'p-1042' })));
      expect(error?.kind).toBe('conflict');
    });

    it('rechaza un rango de fechas inválido (validation)', async () => {
      const api = createApi();
      const reversed = await errorOf(firstValueFrom(api.create({ ...NEW, startDate: '2026-12-01', endDate: '2026-11-01' })));
      const impossible = await errorOf(firstValueFrom(api.create({ ...NEW, startDate: '2026-02-30' })));

      expect(reversed?.kind).toBe('validation');
      expect(impossible?.kind).toBe('validation');
    });

    it('guarda el correo del responsable normalizado y es opcional', async () => {
      const api = createApi();
      const withEmail = await firstValueFrom(api.create({ ...NEW, ownerEmail: '  Resp@Empresa.COM ' }));
      const without = await firstValueFrom(api.create({ ...NEW, code: 'P-9001' }));

      expect(withEmail.ownerEmail).toBe('resp@empresa.com');
      expect(without.ownerEmail).toBeUndefined();
    });

    it('rechaza un correo inválido (validation)', async () => {
      const error = await errorOf(firstValueFrom(createApi().create({ ...NEW, ownerEmail: 'no-es-correo' })));
      expect(error?.kind).toBe('validation');
    });

    it('persiste entre instancias', async () => {
      await firstValueFrom(createApi().create(NEW));

      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [MockProjectsApi, { provide: StorageService, useValue: storage }],
      });
      const page = await firstValueFrom(createApi().list({ ...QUERY, search: 'P-9000' }));
      expect(page.total).toBe(1);
    });
  });

  describe('actualizar', () => {
    it('cambia solo los campos enviados', async () => {
      const api = createApi();
      const updated = await firstValueFrom(api.update('p-1', { status: 'completed', progress: 100 }));

      expect(updated).toMatchObject({ status: 'completed', progress: 100, name: 'Conjunto Residencial Nuvolí 53' });
    });

    it('actualiza y vacía el correo del responsable', async () => {
      const api = createApi();
      const set = await firstValueFrom(api.update('p-1', { ownerEmail: 'Nuevo@Empresa.com' }));
      expect(set.ownerEmail).toBe('nuevo@empresa.com');
      const cleared = await firstValueFrom(api.update('p-1', { ownerEmail: null }));
      expect(cleared.ownerEmail).toBeUndefined();
      const invalid = await errorOf(firstValueFrom(api.update('p-1', { ownerEmail: 'x' })));
      expect(invalid?.kind).toBe('validation');
    });

    it('description: null la vacía', async () => {
      const updated = await firstValueFrom(createApi().update('p-1', { description: null }));
      expect(updated.description).toBeUndefined();
    });

    it('permite conservar el propio código pero no tomar el de otro', async () => {
      const api = createApi();
      await expect(firstValueFrom(api.update('p-1', { code: 'P-1042' }))).resolves.toBeTruthy();
      const error = await errorOf(firstValueFrom(api.update('p-1', { code: 'P-1045' })));
      expect(error?.kind).toBe('conflict');
    });

    it('valida el rango contra el estado resultante', async () => {
      const error = await errorOf(firstValueFrom(createApi().update('p-1', { endDate: '2026-01-01' })));
      expect(error?.kind).toBe('validation');
    });

    it('not-found si no existe', async () => {
      const error = await errorOf(firstValueFrom(createApi().update('zzz', { name: 'x' })));
      expect(error?.kind).toBe('not-found');
    });
  });

  describe('archivar', () => {
    it('lo quita del listado y de las consultas por id', async () => {
      const api = createApi();
      await firstValueFrom(api.archive('p-1'));

      const page = await firstValueFrom(api.list(QUERY));
      expect(page.items.some((p) => p.id === 'p-1')).toBe(false);
      expect((await errorOf(firstValueFrom(api.get('p-1'))))?.kind).toBe('not-found');
    });

    it('not-found al archivar dos veces', async () => {
      const api = createApi();
      await firstValueFrom(api.archive('p-1'));
      expect((await errorOf(firstValueFrom(api.archive('p-1'))))?.kind).toBe('not-found');
    });
  });

  describe('resumen y facetas', () => {
    it('cuenta por estado y calcula los KPIs', async () => {
      const summary = await firstValueFrom(createApi().summary());

      expect(summary.total).toBe(PROJECTS_SEED.length);
      expect(summary.byStatus.completed).toBe(1);
      expect(summary.completedPercentage).toBe(Math.round((1 / PROJECTS_SEED.length) * 100));
      expect(summary.attention).toBeLessThanOrEqual(summary.byStatus.not_started + summary.byStatus.in_progress);
    });

    it('lista clientes y responsables distintos y ordenados', async () => {
      const facets = await firstValueFrom(createApi().facets());

      expect(new Set(facets.clients).size).toBe(facets.clients.length);
      expect(facets.clients).toEqual([...facets.clients].sort((a, b) => a.localeCompare(b, 'es')));
      expect(facets.owners).toContain('Carlos Pérez');
    });
  });
});
