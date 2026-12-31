import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';

import { AppConfigService } from '@core/config/services/app-config.service';
import { StorageService } from '@core/storage';

import { ProjectPhotosApi } from '../../services/project-photos-api';
import { ProjectWorkApi } from '../../services/project-work-api';
import { ProjectsApi } from '../../services/projects-api';
import {
  FakePhotosApi,
  FakeProjectsApi,
  FakeWorkApi,
  MemoryStorage,
  appError,
  makeProject,
} from '../../services/testing/projects-testing';
import { ProjectDetailPage } from './project-detail.page';

const PHOTO = { id: 'ph-1', code: 'FOT-AAAA', area: 'Fachada', date: '', imageUrl: 'http://files/1', fileName: 'a.png' };
const TASK = { id: 't-1', name: 'Revisar estructura', assignee: 'Ana', dueDate: '', status: 'pending' as const };

describe('ProjectDetailPage: eliminaciones críticas', () => {
  let photosApi: FakePhotosApi;
  let workApi: FakeWorkApi;
  let fixture: ComponentFixture<ProjectDetailPage>;
  let root: HTMLElement;

  const dialog = () => root.querySelector('[role="alertdialog"]');
  const dialogButton = (label: string) =>
    [...(dialog()?.querySelectorAll<HTMLButtonElement>('button') ?? [])].find((b) => b.textContent?.includes(label))!;
  const click = (selector: string) => {
    root.querySelector<HTMLElement>(selector)!.click();
    fixture.detectChanges();
  };
  const escape = () => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
  };

  beforeEach(async () => {
    photosApi = new FakePhotosApi();
    photosApi.stored = [PHOTO];
    const api = new FakeProjectsApi();
    api.items = [makeProject({ id: 'p-1' })];
    workApi = new FakeWorkApi();
    workApi.work = { team: [], invitations: [], tasks: [TASK], activities: [] };

    TestBed.configureTestingModule({
      imports: [ProjectDetailPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AppConfigService, useValue: { apiUrlFor: (path: string) => path } },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'p-1' })), snapshot: { queryParamMap: convertToParamMap({}) }, queryParamMap: of(convertToParamMap({})) } },
        { provide: ProjectsApi, useValue: api },
        { provide: ProjectPhotosApi, useValue: photosApi },
        { provide: ProjectWorkApi, useValue: workApi },
        { provide: StorageService, useValue: new MemoryStorage() },
      ],
    });
    fixture = TestBed.createComponent(ProjectDetailPage);
    root = fixture.nativeElement;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  describe('fotografías', () => {
    it('sin áreas no ofrece mover la foto', () => {
      expect(root.querySelector('.photo-card__check')).toBeNull();
      expect(root.querySelectorAll('.photo-card')).toHaveLength(1);
    });

    it('no borra al primer clic: pide confirmar diciendo qué foto y qué consecuencia tiene', () => {
      click('.photo-card__delete-btn');

      expect(photosApi.removed).toEqual([]);
      expect(dialog()?.textContent).toContain('¿Eliminar esta fotografía?');
      expect(dialog()?.textContent).toContain('FOT-AAAA · Fachada');
      expect(dialog()?.textContent).toContain('no se podrá recuperar');
    });

    it('cancelar la deja intacta', () => {
      click('.photo-card__delete-btn');
      dialogButton('Cancelar').click();
      fixture.detectChanges();

      expect(photosApi.removed).toEqual([]);
      expect(dialog()).toBeNull();
      expect(root.querySelectorAll('.photo-card')).toHaveLength(1);
    });

    it('confirmar la elimina en el servidor, la quita de la galería y avisa', () => {
      click('.photo-card__delete-btn');
      dialogButton('Eliminar fotografía').click();
      fixture.detectChanges();

      expect(photosApi.removed).toEqual(['ph-1']);
      expect(dialog()).toBeNull();
      expect(root.querySelectorAll('.photo-card')).toHaveLength(0);
      expect(root.querySelector('.project-detail__toast')?.textContent).toContain('FOT-AAAA eliminada');
    });

    it('si el servidor la rechaza, la foto sigue ahí y se explica el motivo', () => {
      photosApi.failRemove = appError('forbidden');
      click('.photo-card__delete-btn');
      dialogButton('Eliminar fotografía').click();
      fixture.detectChanges();

      expect(root.querySelectorAll('.photo-card')).toHaveLength(1);
      expect(root.querySelector('.project-detail__toast')?.textContent).toContain('No se pudo eliminar FOT-AAAA');
    });

    it('desde el visor también pide confirmar, y Esc cancela la confirmación sin cerrar el visor', () => {
      click('.photo-card__preview');
      expect(root.querySelector('.photo-lightbox-backdrop')).not.toBeNull();

      click('.photo-lightbox__delete');
      expect(dialog()).not.toBeNull();
      expect(photosApi.removed).toEqual([]);

      escape();
      expect(dialog()).toBeNull();
      expect(root.querySelector('.photo-lightbox-backdrop')).not.toBeNull();
      expect(photosApi.removed).toEqual([]);
    });

    it('al eliminar desde el visor, este se cierra', () => {
      click('.photo-card__preview');
      click('.photo-lightbox__delete');
      dialogButton('Eliminar fotografía').click();
      fixture.detectChanges();

      expect(root.querySelector('.photo-lightbox-backdrop')).toBeNull();
      expect(photosApi.removed).toEqual(['ph-1']);
    });
  });

  describe('tareas', () => {
    it('pide confirmar antes de eliminar y solo entonces la quita', () => {
      click('.project-task-row__delete');
      expect(root.querySelectorAll('.project-task-row__delete')).toHaveLength(1);
      expect(dialog()?.textContent).toContain('¿Eliminar esta actividad?');
      expect(dialog()?.textContent).toContain('Revisar estructura');

      dialogButton('Eliminar actividad').click();
      fixture.detectChanges();

      expect(root.querySelectorAll('.project-task-row__delete')).toHaveLength(0);
      expect(root.querySelector('.project-detail__toast')?.textContent).toContain('eliminada');
    });

    it('el estado no cambia con un toque: se edita la tarea y se guarda', async () => {
      root.querySelector<HTMLElement>('.task-badge')!.click();
      root.querySelector<HTMLElement>('.task-state-icon')!.click();
      fixture.detectChanges();
      expect(workApi.updated).toEqual([]);

      click('.project-task-row__edit');
      await fixture.whenStable();
      fixture.detectChanges();
      expect(root.querySelector('#task-drawer-title')?.textContent).toContain('Editar actividad');
      expect(root.querySelector<HTMLInputElement>('#project-task-name')?.value).toBe('Revisar estructura');

      const status = [...root.querySelectorAll<HTMLButtonElement>('[aria-label="Estado de la actividad"] button')];
      status.find((b) => b.textContent?.includes('Completada'))!.click();
      expect(workApi.updated).toEqual([]);

      root.querySelector('#project-tasks-form')!.dispatchEvent(new Event('submit'));
      fixture.detectChanges();
      expect(workApi.updated[0]).toMatchObject({ taskId: 't-1', task: { status: 'completed' } });
      expect(root.querySelector('.task-drawer')).toBeNull();
    });

    it('cancelar conserva la tarea', () => {
      click('.project-task-row__delete');
      dialogButton('Cancelar').click();
      fixture.detectChanges();

      expect(root.querySelectorAll('.project-task-row__delete')).toHaveLength(1);
    });
  });
});
