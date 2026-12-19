import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiService } from '@core/http/api.service';
import { NotificationService } from '@core/notifications';
import { StorageService } from '@core/storage';
import { createAppError } from '@shared/models/app-error.model';

import { ProjectPhotosApi } from '../../services/project-photos-api';
import { ProjectsApi } from '../../services/projects-api';
import { FakePhotosApi, FakeProjectsApi, MemoryStorage } from '../../services/testing/projects-testing';
import { ProjectNewPage } from './project-new.page';

describe('ProjectNewPage', () => {
  let api: FakeProjectsApi;
  const http = { get: vi.fn(), put: vi.fn(() => of({})) };
  let photosApi: FakePhotosApi;
  let fixture: ComponentFixture<ProjectNewPage>;
  let root: HTMLElement;

  const $ = <T extends HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  const type = (id: string, value: string) => {
    const input = $<HTMLInputElement>(id);
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const blur = (id: string) => {
    $(id).dispatchEvent(new Event('blur'));
    fixture.detectChanges();
  };
  const save = () => {
    const button = root.querySelector<HTMLButtonElement>('.project-new-page__btn--primary')!;
    button.click();
    fixture.detectChanges();
  };
  const fillRequired = () => {
    type('project-name', 'Remodelación sede norte');
    type('project-client', 'Acme S.A.S.');
    type('project-owner', 'Laura Gómez');
  };

  beforeEach(async () => {
    api = new FakeProjectsApi();
    http.put.mockClear();
    photosApi = new FakePhotosApi();
    await TestBed.configureTestingModule({
      imports: [ProjectNewPage],
      providers: [
        provideRouter([]),
        { provide: ProjectsApi, useValue: api },
        { provide: ApiService, useValue: http },
        { provide: ProjectPhotosApi, useValue: photosApi },
        { provide: StorageService, useValue: new MemoryStorage() },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProjectNewPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    root = fixture.nativeElement;
  });

  describe('salir con datos sin guardar', () => {
    it('sin datos permite salir sin preguntar', () => {
      expect(fixture.componentInstance.canLeave()).toBe(true);
    });

    it('con datos pregunta; "Seguir editando" se queda y conserva lo escrito', async () => {
      type('project-name', 'Mi proyecto');
      const leaving = fixture.componentInstance.canLeave() as Promise<boolean>;
      fixture.detectChanges();

      expect(root.querySelector('[role="alertdialog"]')?.textContent).toContain('¿Salir sin guardar?');
      [...root.querySelectorAll<HTMLButtonElement>('[role="alertdialog"] button')]
        .find((b) => b.textContent?.includes('Seguir editando'))!.click();
      fixture.detectChanges();

      expect(await leaving).toBe(false);
      expect(root.querySelector('[role="alertdialog"]')).toBeNull();
      expect($<HTMLInputElement>('project-name').value).toBe('Mi proyecto');
    });

    it('"Salir sin guardar" permite abandonar', async () => {
      type('project-client', 'Acme');
      const leaving = fixture.componentInstance.canLeave() as Promise<boolean>;
      fixture.detectChanges();
      [...root.querySelectorAll<HTMLButtonElement>('[role="alertdialog"] button')]
        .find((b) => b.textContent?.includes('Salir sin guardar'))!.click();

      expect(await leaving).toBe(true);
    });

    it('tras guardar con éxito ya no pregunta al navegar al detalle', () => {
      vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      fillRequired();
      save();

      expect(fixture.componentInstance.canLeave()).toBe(true);
    });
  });

  describe('campos', () => {
    it('cliente y responsable son texto libre, sin opciones precargadas ni valores por defecto', () => {
      expect($<HTMLInputElement>('project-client').value).toBe('');
      expect($<HTMLInputElement>('project-owner').value).toBe('');
      expect(root.querySelector('datalist')).toBeNull();
      expect($<HTMLInputElement>('project-client').getAttribute('list')).toBeNull();
    });

    it('ofrece el correo del responsable como campo de tipo email, opcional', () => {
      const email = $<HTMLInputElement>('project-owner-email');
      expect(email.type).toBe('email');
      expect(email.required).toBe(false);
    });

    it('lleva el foco al nombre al abrir', () => {
      expect(document.activeElement?.id).toBe('project-name');
    });

    it('sugiere un código editable', () => {
      expect($<HTMLInputElement>('project-code').value).toMatch(/^P-\d{3}$/);
    });
  });

  describe('validación', () => {
    it('no muestra errores antes de que el usuario interactúe', () => {
      expect(root.querySelectorAll('[role="alert"]')).toHaveLength(0);
    });

    it('muestra el error de un campo al salir de él vacío', () => {
      blur('project-client');
      expect(root.textContent).toContain('Indica el cliente o contratante.');
      expect($('project-client').getAttribute('aria-invalid')).toBe('true');
    });

    it('al guardar con datos incompletos, no envía y lleva el foco al primer campo inválido', () => {
      const create = vi.spyOn(api, 'create');
      save();

      expect(create).not.toHaveBeenCalled();
      expect(root.textContent).toContain('Escribe el nombre del proyecto.');
      expect(root.textContent).toContain('Indica el cliente o contratante.');
      expect(root.textContent).toContain('Indica quién es el responsable del proyecto.');
      expect(document.activeElement?.id).toBe('project-name');
    });

    it('rechaza un correo mal formado pero lo deja vacío sin problema', () => {
      type('project-owner-email', 'no-es-correo');
      blur('project-owner-email');
      expect(root.textContent).toContain('Escribe un correo válido');

      type('project-owner-email', '');
      expect(root.textContent).not.toContain('Escribe un correo válido');
    });

    it('rechaza un código con caracteres no permitidos', () => {
      type('project-code', 'P 001!');
      blur('project-code');
      expect(root.textContent).toContain('Usa solo letras, números, guiones');
    });
  });

  describe('guardado', () => {
    it('envía los datos limpios y omite el correo y la descripción si están vacíos', () => {
      const create = vi.spyOn(api, 'create');
      fillRequired();
      type('project-code', '  P-777  ');
      save();

      expect(create).toHaveBeenCalledTimes(1);
      const sent = create.mock.calls[0][0];
      expect(sent).toMatchObject({
        code: 'P-777',
        name: 'Remodelación sede norte',
        client: 'Acme S.A.S.',
        owner: 'Laura Gómez',
        ownerEmail: undefined,
        description: undefined,
      });
    });

    it('envía el correo del responsable cuando se escribe', () => {
      const create = vi.spyOn(api, 'create');
      fillRequired();
      type('project-owner-email', ' laura@acme.com ');
      save();

      expect(create.mock.calls[0][0].ownerEmail).toBe('laura@acme.com');
    });

    it('al crear, navega al detalle del proyecto', () => {
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      fillRequired();
      save();

      expect(navigate).toHaveBeenCalledWith(['/app/projects', 'p-new']);
    });

    describe('fotografías', () => {
      const PHOTO = `data:image/jpeg;base64,${btoa('contenido')}`;
      const stage = (names: string[]) => {
        const page = fixture.componentInstance as unknown as { photos: { set(v: unknown[]): void } };
        page.photos.set(names.map((name, i) => ({ id: `s-${i}`, previewUrl: PHOTO, name, sizeLabel: '1 KB', code: `F${i}` })));
        fixture.detectChanges();
      };

      it('sube cada foto al servidor y luego abre el detalle', () => {
        const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
        stage(['a.jpg', 'b.jpg']);
        fillRequired();
        save();

        expect(photosApi.uploads.map((u) => u.photo.fileName)).toEqual(['a.jpg', 'b.jpg']);
        expect(photosApi.uploads[0]).toMatchObject({ projectId: 'p-new' });
        expect(photosApi.uploads[0].photo.file.size).toBeGreaterThan(0);
        expect(navigate).toHaveBeenCalledWith(['/app/projects', 'p-new']);
      });

      it('si una foto falla, el proyecto se crea igual, se avisa cuál y se abre el detalle', () => {
        const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
        const notifications = TestBed.inject(NotificationService);
        const warning = vi.spyOn(notifications, 'warning');
        photosApi.failFiles.set(
          'grande.jpg',
          createAppError({ kind: 'client', userMessage: 'genérico', technicalMessage: '"grande.jpg" supera el máximo permitido' }),
        );
        stage(['ok.jpg', 'grande.jpg']);
        fillRequired();
        save();

        expect(photosApi.stored.map((p) => p.fileName)).toEqual(['ok.jpg']);
        expect(warning).toHaveBeenCalledTimes(1);
        expect(warning.mock.calls[0][0]).toContain('supera el máximo permitido');
        expect(navigate).toHaveBeenCalledWith(['/app/projects', 'p-new']);
      });

      it('sin fotos no hace subidas', () => {
        vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
        fillRequired();
        save();
        expect(photosApi.uploads).toHaveLength(0);
      });
    });

    it('un código duplicado se muestra junto al campo y devuelve el foco allí', () => {
      api.failWith = createAppError({
        kind: 'conflict',
        userMessage: 'genérico',
        technicalMessage: 'Ya existe un proyecto con ese código en este tenant',
      });
      fillRequired();
      save();

      expect($('project-code').getAttribute('aria-invalid')).toBe('true');
      expect(root.querySelector('#project-code-error')?.textContent).toContain('Ya existe un proyecto con ese código');
      expect(document.activeElement?.id).toBe('project-code');

      // Al corregir el código, el error del servidor desaparece.
      type('project-code', 'P-778');
      expect(root.querySelector('#project-code-error')).toBeNull();
    });

    it('otros errores del servidor se muestran en el aviso superior y permiten reintentar', () => {
      api.failWith = createAppError({
        kind: 'conflict',
        userMessage: 'genérico',
        technicalMessage: 'Se alcanzó el límite de proyectos de este plan',
      });
      fillRequired();
      save();

      expect(root.querySelector('.project-new-page__alert')?.textContent).toContain('límite de proyectos');
      expect(root.querySelector<HTMLButtonElement>('.project-new-page__btn--primary')!.disabled).toBe(false);
    });
  });

  it('guarda la ubicación marcada en el mapa al crear el proyecto', async () => {
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fillRequired();
    const page = fixture.componentInstance as unknown as {
      location: { set(point: { latitude: number; longitude: number }): void };
    };
    page.location.set({ latitude: 4.71, longitude: -74.07 });
    save();
    await fixture.whenStable();

    expect(http.put).toHaveBeenCalledWith(
      expect.stringContaining('/location'),
      { latitude: 4.71, longitude: -74.07, radiusMeters: 150 },
      { silentError: true },
    );
  });
});
