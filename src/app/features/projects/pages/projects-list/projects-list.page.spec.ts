import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { StorageService } from '@core/storage';

import { ProjectPhotosApi } from '../../services/project-photos-api';
import { ProjectWorkApi } from '../../services/project-work-api';
import { ProjectsApi } from '../../services/projects-api';
import { ProjectsService } from '../../services/projects.service';
import {
  FakePhotosApi,
  FakeProjectsApi,
  FakeWorkApi,
  MemoryStorage,
  appError,
  makeProject,
} from '../../services/testing/projects-testing';
import { ProjectsListPage } from './projects-list.page';

describe('ProjectsListPage: estados sin filas', () => {
  let api: FakeProjectsApi;
  let fixture: ComponentFixture<ProjectsListPage>;
  let root: HTMLElement;

  const text = () => root.textContent ?? '';
  const render = async () => {
    fixture = TestBed.createComponent(ProjectsListPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    root = fixture.nativeElement;
  };

  beforeEach(() => {
    api = new FakeProjectsApi();
    TestBed.configureTestingModule({
      imports: [ProjectsListPage],
      providers: [
        provideRouter([]),
        { provide: ProjectsApi, useValue: api },
        { provide: ProjectPhotosApi, useValue: new FakePhotosApi() },
        { provide: ProjectWorkApi, useValue: new FakeWorkApi() },
        { provide: StorageService, useValue: new MemoryStorage() },
      ],
    });
  });

  it('sin proyectos: invita a crear el primero y no muestra buscador, filtros ni paginador', async () => {
    await render();

    expect(text()).toContain('Aún no tienes proyectos');
    const cta = root.querySelector<HTMLAnchorElement>('.projects-empty__btn--primary')!;
    expect(cta.textContent).toContain('Crear primer proyecto');
    expect(cta.getAttribute('href')).toBe('/app/projects/new');
    expect(root.querySelector('.projects-toolbar')).toBeNull();
    expect(root.querySelector('.projects-table-card__footer')).toBeNull();
    expect(root.querySelector('.projects-page__btn--secondary')).toBeNull();
    expect(text()).not.toContain('Mostrando 0');
  });

  it('con proyectos no muestra ningún estado vacío y sí el buscador y el paginador', async () => {
    api.items = [makeProject()];
    await render();

    expect(root.querySelector('.projects-empty')).toBeNull();
    expect(root.querySelector('.projects-toolbar')).not.toBeNull();
    expect(root.querySelector('.projects-table-card__footer')).not.toBeNull();
  });

  describe('sin resultados con filtros', () => {
    beforeEach(async () => {
      await render();
      TestBed.inject(ProjectsService).load({ search: 'torre', client: 'Acme', status: 'completed' });
      fixture.detectChanges();
    });

    it('explica que ninguno coincide y muestra cada filtro aplicado', () => {
      expect(text()).toContain('Ningún proyecto coincide');
      const chips = [...root.querySelectorAll('.projects-empty__chip')].map((c) => c.textContent?.replace(/\s+/g, '') ?? '');
      expect(chips).toEqual(['Búsqueda:“torre”', 'Cliente:Acme', 'Estado:Completado']);
      // Con filtros activos el usuario sigue viendo el buscador para cambiarlos.
      expect(root.querySelector('.projects-toolbar')).not.toBeNull();
    });

    it('quitar una etiqueta elimina solo ese filtro', () => {
      root.querySelectorAll<HTMLButtonElement>('.projects-empty__chip')[1].click();

      expect(api.listCalls.at(-1)).toMatchObject({ search: 'torre', client: undefined, status: 'completed' });
    });

    it('"Limpiar todos los filtros" los quita todos', () => {
      root.querySelector<HTMLButtonElement>('.projects-empty__btn--primary')!.click();

      expect(api.listCalls.at(-1)).toMatchObject({ search: undefined, client: undefined, status: undefined });
    });
  });

  it('error: permite reintentar y se anuncia como alerta', async () => {
    api.failWith = appError('server');
    await render();

    expect(text()).toContain('No pudimos cargar los proyectos');
    expect(root.querySelector('.projects-empty [role="alert"]')).not.toBeNull();

    api.failWith = null;
    api.items = [makeProject({ name: 'Recuperado' })];
    const before = api.listCalls.length;
    root.querySelector<HTMLButtonElement>('.projects-empty__btn--primary')!.click();
    fixture.detectChanges();

    expect(api.listCalls.length).toBeGreaterThan(before);
    expect(text()).toContain('Recuperado');
  });

  it('página sin filas pero con proyectos (p. ej. se archivó el último de la página): no dice "aún no tienes"', async () => {
    await render();
    api.items = [];
    const service = TestBed.inject(ProjectsService);
    vi.spyOn(api, 'list').mockReturnValue(
      (await import('rxjs')).of({ items: [], total: 7, limit: 20, offset: 20 }),
    );
    service.load({ offset: 20 });
    fixture.detectChanges();

    expect(text()).toContain('Esta página ya no tiene proyectos');
    expect(text()).not.toContain('Aún no tienes proyectos');
    expect(text()).toContain('7 proyectos en total');
    root.querySelector<HTMLButtonElement>('.projects-empty__btn--primary')!.click();
    expect(api.list).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 0 }));
  });

  it('navega al detalle al hacer clic en una fila (no se rompió el listado)', async () => {
    api.items = [makeProject({ id: 'p-9' })];
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await render();

    root.querySelector<HTMLElement>('.projects-table__row')!.click();
    expect(navigate).toHaveBeenCalledWith(['/app/projects', 'p-9']);
  });
});
