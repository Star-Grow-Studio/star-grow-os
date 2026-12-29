import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { UnsavedChangesService } from '@shared/utils/unsaved-changes';

import { ProjectWorkApi } from '../../services/project-work-api';
import { FakeWorkApi, makeProject } from '../../services/testing/projects-testing';
import { ProjectRolesDrawerComponent } from './project-roles-drawer.component';

describe('ProjectRolesDrawerComponent', () => {
  let fixture: ComponentFixture<ProjectRolesDrawerComponent>;
  let root: HTMLElement;
  let api: FakeWorkApi;
  const closed = vi.fn();

  const click = async (selector: string) => {
    root.querySelector<HTMLElement>(selector)!.click();
    await fixture.whenStable();
  };
  const press = async (text: string) => {
    [...root.querySelectorAll('button')].find((b) => b.textContent?.includes(text))!.click();
    await fixture.whenStable();
  };
  const type = async (selector: string, value: string) => {
    const field = root.querySelector<HTMLInputElement>(selector)!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };

  beforeEach(async () => {
    closed.mockClear();
    api = new FakeWorkApi();
    api.roleList = [
      { id: 'r-1', name: 'Residente', active: true, people: 2 },
      { id: 'r-2', name: 'Calidad', active: true, people: 0 },
    ];
    TestBed.configureTestingModule({ providers: [{ provide: ProjectWorkApi, useValue: api }] });
    fixture = TestBed.createComponent(ProjectRolesDrawerComponent);
    fixture.componentRef.setInput('project', makeProject({ id: 'p-1' }));
    fixture.componentInstance.closeDrawer.subscribe(closed);
    root = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('agrega un cargo y lo muestra', async () => {
    await type('input[aria-label="Nuevo cargo"]', 'Topógrafo');
    await press('Agregar');
    expect(root.textContent).toContain('Topógrafo');
    expect(root.querySelector<HTMLInputElement>('input[aria-label="Nuevo cargo"]')!.value).toBe('');
  });

  it('solo deja quitar el que nadie tiene; el que está en uso se desactiva', async () => {
    expect(root.querySelector('[aria-label="Quitar Residente"]')).toBeNull();
    await click('[aria-label="Quitar Calidad"]');
    expect(root.textContent).not.toContain('Calidad');

    await click('[aria-label="Desactivar Residente"]');
    expect(root.textContent).toContain('Desactivado');
  });

  it('cambia el nombre', async () => {
    await click('[aria-label="Cambiar nombre de Residente"]');
    await type('input[aria-label="Nombre de Residente"]', 'Residente de obra');
    await press('Guardar');
    expect(root.textContent).toContain('Residente de obra');
  });

  it('pregunta antes de cerrar con un cargo escrito y sin agregar', async () => {
    await type('input[aria-label="Nuevo cargo"]', 'Topógrafo');
    await press('Listo');
    expect(closed).not.toHaveBeenCalled();
    TestBed.inject(UnsavedChangesService).answer(true);
    await fixture.whenStable();
    expect(closed).toHaveBeenCalled();
  });
});
